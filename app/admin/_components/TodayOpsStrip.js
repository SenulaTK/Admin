"use client";

import { useLanguage } from "../../context/LanguageContext";

/**
 * Compact operational status strip at the top of the Admin Portal showing
 * live Arrivals, Departures, In-House, Next 7 Days, and Pending Confirmation
 * quick-filter pills alongside keyboard shortcut hints.
 */
export default function TodayOpsStrip({
  todayOps,
  activeTab,
  bookingOpFilter,
  isFullAdmin,
  onSelectOpFilter,
  onSelectPending,
  onClearOpFilter,
}) {
  const { t } = useLanguage();
  const pills = [
    { key: "arrivals_today", label: `${t("admin.arrivalsLabel", "Arrivals")} (${todayOps.arrivalsToday})`, activeColor: "#4ade80" },
    { key: "departures_today", label: `${t("admin.departuresLabel", "Departures")} (${todayOps.departuresToday})`, activeColor: "#38bdf8" },
    { key: "in_house", label: `${t("admin.inHouseLabel", "In-House")} (${todayOps.inHouseToday})`, activeColor: "#e2b970" },
    { key: "next_7_days", label: t("admin.next7Days", "Next 7 Days"), activeColor: "#c084fc" },
  ];

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "8px",
        marginBottom: "1rem",
        padding: "10px 14px",
        borderRadius: "12px",
        background: "rgba(12, 29, 21, 0.72)",
        border: "1px solid rgba(226, 185, 112, 0.18)",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
        <span
          style={{
            fontSize: "0.75rem",
            fontWeight: 700,
            color: "var(--color-gold)",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
          }}
        >
          {t("admin.todaysOps", "Today's Ops:")}
        </span>
        {pills.map((pill) => {
          const isActive = activeTab === "bookings" && bookingOpFilter === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => onSelectOpFilter(isActive ? "all" : pill.key)}
              style={{
                padding: "4px 10px",
                borderRadius: "999px",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: "pointer",
                border: isActive ? `1px solid ${pill.activeColor}` : "1px solid rgba(255,255,255,0.12)",
                background: isActive ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.03)",
                color: isActive ? pill.activeColor : "var(--color-text-muted)",
              }}
            >
              {pill.label}
            </button>
          );
        })}
        {todayOps.pendingCount > 0 && (
          <button
            type="button"
            onClick={onSelectPending}
            style={{
              padding: "4px 10px",
              borderRadius: "999px",
              fontSize: "0.75rem",
              fontWeight: 700,
              cursor: "pointer",
              border: "1px solid rgba(251, 191, 36, 0.55)",
              background: "rgba(251, 191, 36, 0.16)",
              color: "#fde68a",
            }}
          >
            ⏳ {todayOps.pendingCount} {t("admin.pendingConfirmation", "Pending Confirmation")}
          </button>
        )}
        {bookingOpFilter !== "all" && (
          <button
            type="button"
            onClick={onClearOpFilter}
            style={{
              padding: "4px 8px",
              borderRadius: "999px",
              fontSize: "0.72rem",
              cursor: "pointer",
              border: "none",
              background: "transparent",
              color: "#fca5a5",
              textDecoration: "underline",
            }}
          >
            {t("admin.clearFilter", "Clear filter")}
          </button>
        )}
      </div>
      <div style={{ fontSize: "0.72rem", color: "var(--color-text-muted)" }}>
        {t("admin.shortcutsLabel", "Shortcuts:")}{" "}
        <kbd style={{ padding: "1px 5px", borderRadius: "4px", border: "1px solid rgba(255,255,255,0.2)" }}>/</kbd>{" "}
        {t("admin.shortcutSearch", "Search")}
        {isFullAdmin && (
          <>
            {" "}
            ·{" "}
            <kbd style={{ padding: "1px 5px", borderRadius: "4px", border: "1px solid rgba(255,255,255,0.2)" }}>
              N
            </kbd>{" "}
            {t("admin.shortcutWalkIn", "Walk-In")}
          </>
        )}
      </div>
    </div>
  );
}
