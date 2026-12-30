"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { Search, X, Plus, CalendarRange, TrendingUp, Lock, Bed, ArrowRight } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

export default function CommandPalette({
  isOpen,
  onClose,
  reservations = [],
  isFullAdmin = false,
  onSelectBooking,
  onSelectTab,
  onOpenWalkIn,
}) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    const timer = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const quickActions = useMemo(() => {
    const list = [
      { id: "go-command", label: t("admin.cmdGoCommand", "Go to Command Center (Today's Ops)"), icon: Bed, run: () => onSelectTab("command") },
      { id: "go-chart", label: t("admin.cmdGoChart", "Open Interactive Cabana Tape Chart"), icon: CalendarRange, run: () => onSelectTab("matrix") },
      { id: "go-analytics", label: t("admin.cmdGoAnalytics", "Open Revenue & Yield Analytics"), icon: TrendingUp, run: () => onSelectTab("dashboard") },
    ];
    if (isFullAdmin) {
      list.unshift({ id: "new-walkin", label: t("admin.cmdNewWalkIn", "Create Manual Booking"), icon: Plus, run: () => onOpenWalkIn() });
      list.push({ id: "go-bulk", label: t("admin.cmdGoBulk", "Bulk Lock / Free Cabana Dates"), icon: Lock, run: () => onSelectTab("bulk") });
    }
    const q = query.trim().toLowerCase();
    return q ? list.filter((a) => a.label.toLowerCase().includes(q)) : list;
  }, [query, isFullAdmin, onSelectTab, onOpenWalkIn, t]);

  const matchedBookings = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = Array.isArray(reservations) ? reservations : [];
    if (!q) return list.slice(0, 5);
    return list
      .filter((b) => {
        const hay = [
          b.id,
          b.guest?.fullName,
          b.guest?.phone,
          b.guest?.email,
          b.stay?.checkIn,
          b.status,
          ...(Array.isArray(b.allocatedRooms) ? b.allocatedRooms.map((r) => `cabana ${r}`) : []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 7);
  }, [reservations, query]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("admin.quickSearch", "Quick Search")}
      className="pms-cmd-backdrop"
      onClick={onClose}
    >
      <div className="pms-cmd-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pms-cmd-input-row">
          <Search size={16} color="var(--color-gold)" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("admin.cmdPlaceholder", "Search guests, booking IDs, phone, cabana, or actions…")}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" onClick={onClose} aria-label={t("admin.closeBtn", "Close")} className="pms-cmd-close">
            <X size={15} />
          </button>
        </div>

        <div className="pms-cmd-body">
          {quickActions.length > 0 && (
            <div className="pms-cmd-group">
              <div className="pms-cmd-group-title">{t("admin.cmdQuickActions", "Quick Actions")}</div>
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    className="pms-cmd-item"
                    onClick={() => {
                      act.run();
                      onClose();
                    }}
                  >
                    <Icon size={15} color="var(--color-gold)" />
                    <span>{act.label}</span>
                    <ArrowRight size={13} className="pms-cmd-arrow" />
                  </button>
                );
              })}
            </div>
          )}

          <div className="pms-cmd-group">
            <div className="pms-cmd-group-title">
              {query.trim()
                ? `${t("admin.cmdMatchingRes", "Matching Reservations")} (${matchedBookings.length})`
                : t("admin.cmdRecentRes", "Recent Reservations")}
            </div>
            {matchedBookings.length === 0 ? (
              <div className="pms-cmd-empty">{t("admin.cmdNoMatches", "No matching bookings found.")}</div>
            ) : (
              matchedBookings.map((b) => {
                const rooms = (Array.isArray(b.allocatedRooms) ? b.allocatedRooms : [1]).join(", ");
                return (
                  <button
                    key={b.id}
                    type="button"
                    className="pms-cmd-item"
                    onClick={() => {
                      onSelectBooking(b);
                      onClose();
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1, textAlign: "left" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <strong style={{ color: "#fff" }}>{b.guest?.fullName || "Guest"}</strong>
                        <span className="pms-mono-tag">{b.id}</span>
                        <span className={`pms-status-pill pms-status-pill--${b.status || "pending"}`}>
                          {b.status || "pending"}
                        </span>
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "2px" }}>
                        {b.stay?.checkIn} → {b.stay?.checkOut} · {t("admin.colCabana", "Cabana")} {rooms} · {b.package?.mealPlan || "BB"} · Rs.{" "}
                        {Number(b.pricing?.totalPrice ?? 0).toLocaleString()}
                      </div>
                    </div>
                    <ArrowRight size={13} className="pms-cmd-arrow" />
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
