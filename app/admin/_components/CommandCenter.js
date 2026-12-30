"use client";

import { useMemo } from "react";
import {
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  Bed,
  MessageCircle,
  SlidersHorizontal,
  Plus,
  Bell,
  ArrowRight,
  Lock,
} from "lucide-react";
import { getLocalIsoDate, isActiveBooking } from "../../utils/adminOperations";
import { CABANA_META } from "../../utils/adminAnalytics";
import { useLanguage } from "../../context/LanguageContext";

export default function CommandCenter({
  reservations = [],
  bookedData = {},
  todayOps,
  isFullAdmin = false,
  onAdjustBooking,
  onQuickConfirm,
  onSendStayGuide,
  onStartWalkInForCabana,
  onSelectTab,
  onFilterBookings,
}) {
  const { t } = useLanguage();
  const todayIso = useMemo(() => getLocalIsoDate(), []);

  // Derive live status for each of Cabanas 1..6 for today
  const cabanaCards = useMemo(() => {
    const blockedToday = new Set((bookedData?.[todayIso] || []).map(Number));
    const active = reservations.filter((b) => isActiveBooking(b));

    return [1, 2, 3, 4, 5, 6].map((id) => {
      const arriving = active.find(
        (b) => b.stay?.checkIn === todayIso && (b.allocatedRooms || []).map(Number).includes(id)
      );
      const departing = active.find(
        (b) => b.stay?.checkOut === todayIso && (b.allocatedRooms || []).map(Number).includes(id)
      );
      const inHouse = active.find(
        (b) =>
          b.stay?.checkIn &&
          b.stay?.checkOut &&
          b.stay.checkIn <= todayIso &&
          todayIso < b.stay.checkOut &&
          (b.allocatedRooms || []).map(Number).includes(id)
      );

      if (arriving) {
        return {
          id,
          ...CABANA_META[id],
          state: "arriving",
          label: t("admin.stateArriving", "Arriving Today"),
          booking: arriving,
          sub: `${arriving.guest?.fullName || "Guest"} · ${arriving.package?.mealPlan || "BB"}`,
        };
      }
      if (inHouse) {
        return {
          id,
          ...CABANA_META[id],
          state: "occupied",
          label: t("admin.stateOccupied", "Occupied"),
          booking: inHouse,
          sub: `${inHouse.guest?.fullName || "Guest"} · Out ${inHouse.stay?.checkOut?.slice(5)}`,
        };
      }
      if (departing) {
        return {
          id,
          ...CABANA_META[id],
          state: "checkout",
          label: t("admin.stateCheckout", "Checkout Today"),
          booking: departing,
          sub: `${departing.guest?.fullName || "Guest"} · 11:00 AM`,
        };
      }
      if (blockedToday.has(id)) {
        return {
          id,
          ...CABANA_META[id],
          state: "blocked",
          label: t("admin.stateBlocked", "Admin Blocked"),
          booking: null,
          sub: t("admin.lockedOnCal", "Locked on availability calendar"),
        };
      }
      return {
        id,
        ...CABANA_META[id],
        state: "vacant",
        label: t("admin.stateVacant", "Vacant Ready"),
        booking: null,
        sub: t("admin.openForWalkIn", "Open for walk-in or direct booking"),
      };
    });
  }, [reservations, bookedData, todayIso, t]);

  // Today's Arrivals & Departures Queue
  const todayQueue = useMemo(() => {
    const active = reservations.filter((b) => String(b?.status || "pending").toLowerCase() !== "cancelled");
    return active
      .filter((b) => b.stay?.checkIn === todayIso || b.stay?.checkOut === todayIso)
      .sort((a, b) => {
        const aArr = a.stay?.checkIn === todayIso ? 0 : 1;
        const bArr = b.stay?.checkIn === todayIso ? 0 : 1;
        return aArr - bArr;
      });
  }, [reservations, todayIso]);

  // Pending Approvals Feed
  const pendingBookings = useMemo(() => {
    return reservations
      .filter((b) => String(b?.status || "pending").toLowerCase() === "pending")
      .slice(0, 6);
  }, [reservations]);

  const occupiedCount = cabanaCards.filter((c) => c.state === "occupied" || c.state === "arriving").length;

  return (
    <div className="pms-cc">
      {/* Top 4 Executive Ops KPI Cards */}
      <div className="pms-kpi-grid pms-kpi-grid--4">
        <button
          type="button"
          className="pms-kpi-card"
          onClick={() => onFilterBookings("arrivals_today", "all")}
        >
          <div className="pms-kpi-head">
            <span>{t("admin.arrivalsToday", "Arrivals Today")}</span>
            <span className="pms-kpi-chip pms-kpi-chip--emerald">
              <LogIn size={13} /> {todayOps.arrivalsToday}
            </span>
          </div>
          <div className="pms-kpi-val">{todayOps.arrivalsToday}</div>
          <div className="pms-kpi-sub">{t("admin.checkInFrom2pm", "Check-in from 2:00 PM")}</div>
        </button>

        <button
          type="button"
          className="pms-kpi-card"
          onClick={() => onFilterBookings("departures_today", "all")}
        >
          <div className="pms-kpi-head">
            <span>{t("admin.departuresToday", "Departures Today")}</span>
            <span className="pms-kpi-chip pms-kpi-chip--sky">
              <LogOut size={13} /> {todayOps.departuresToday}
            </span>
          </div>
          <div className="pms-kpi-val">{todayOps.departuresToday}</div>
          <div className="pms-kpi-sub">{t("admin.checkoutBy11am", "Checkout by 11:00 AM")}</div>
        </button>

        <button
          type="button"
          className="pms-kpi-card"
          onClick={() => onFilterBookings("in_house", "all")}
        >
          <div className="pms-kpi-head">
            <span>{t("admin.inHouseCabanas", "In-House Cabanas")}</span>
            <span className="pms-kpi-chip pms-kpi-chip--gold">
              <Bed size={13} /> {occupiedCount}/6
            </span>
          </div>
          <div className="pms-kpi-val">
            {occupiedCount}
            <span className="pms-kpi-denom">/6</span>
          </div>
          <div className="pms-kpi-sub">{todayOps.inHouseToday} {t("admin.activeStaysTonight", "active stays tonight")}</div>
        </button>

        <button
          type="button"
          className={`pms-kpi-card ${todayOps.pendingCount > 0 ? "pms-kpi-card--alert" : ""}`}
          onClick={() => onFilterBookings("all", "pending")}
        >
          <div className="pms-kpi-head">
            <span>{t("admin.pendingApprovals", "Pending Approvals")}</span>
            <span className="pms-kpi-chip pms-kpi-chip--amber">
              <Clock size={13} /> {todayOps.pendingCount}
            </span>
          </div>
          <div className="pms-kpi-val" style={{ color: todayOps.pendingCount > 0 ? "#fbbf24" : "#fff" }}>
            {todayOps.pendingCount}
          </div>
          <div className="pms-kpi-sub">
            {todayOps.pendingCount > 0 ? t("admin.requiresConfirmation", "Requires confirmation") : t("admin.allCaughtUp", "All caught up")}
          </div>
        </button>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="pms-cc-columns">
        {/* Left: 6-Cabana Live Status Grid + Arrivals/Departures Queue */}
        <div className="pms-cc-primary">
          <section className="pms-panel">
            <div className="pms-panel-head">
              <div>
                <h2 className="pms-panel-title">{t("admin.cabanaGridTitle", "6-Cabana Live Status Grid")}</h2>
                <p className="pms-panel-sub">{t("admin.cabanaGridSub", "Click an occupied cabana to adjust, or a vacant cabana to book a walk-in")}</p>
              </div>
              <button
                type="button"
                className="pms-link-btn"
                onClick={() => onSelectTab("matrix")}
              >
                <span>{t("admin.openTapeChart", "Open Tape Chart")}</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="pms-cabana-grid">
              {cabanaCards.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`pms-cabana-card pms-cabana-card--${c.state}`}
                  onClick={() => {
                    if (c.booking) {
                      onAdjustBooking(c.booking);
                    } else if (isFullAdmin && c.state === "vacant") {
                      onStartWalkInForCabana(c.id, todayIso);
                    } else {
                      onSelectTab("matrix");
                    }
                  }}
                >
                  <div className="pms-cabana-top">
                    <span className="pms-cabana-name">{c.name}</span>
                    <span className={`pms-cabana-pill pms-cabana-pill--${c.state}`}>
                      {c.state === "blocked" && <Lock size={10} />}
                      {c.label}
                    </span>
                  </div>
                  <div className="pms-cabana-tier">{c.tier}</div>
                  <div className="pms-cabana-meta">{c.sub}</div>
                </button>
              ))}
            </div>
          </section>

          <section className="pms-panel">
            <div className="pms-panel-head">
              <div>
                <h2 className="pms-panel-title">{t("admin.todaysQueueTitle", "Today's Arrivals & Departures Queue")}</h2>
                <p className="pms-panel-sub">{t("admin.todaysQueueSub", "One-click confirmation, stay adjustment & WhatsApp stay guide")}</p>
              </div>
              <button
                type="button"
                className="pms-link-btn"
                onClick={() => onSelectTab("bookings")}
              >
                <span>{t("admin.allBookings", "All Bookings")}</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {todayQueue.length === 0 ? (
              <div className="pms-empty-box">
                <p>{t("admin.noMovementsToday", "No arrivals or departures scheduled for today")} ({todayIso}).</p>
                {isFullAdmin && (
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ padding: "0.45rem 0.9rem", fontSize: "0.78rem", marginTop: "8px" }}
                    onClick={() => onStartWalkInForCabana(1, todayIso)}
                  >
                    <Plus size={14} /> {t("admin.addWalkInToday", "Add Walk-In for Today")}
                  </button>
                )}
              </div>
            ) : (
              <div className="pms-table-wrap">
                <table className="pms-table">
                  <thead>
                    <tr>
                      <th>{t("admin.colGuest", "Guest")}</th>
                      <th>{t("admin.colMovement", "Movement")}</th>
                      <th>{t("admin.colCabana", "Cabana")}</th>
                      <th>{t("admin.colPlan", "Plan")}</th>
                      <th>{t("admin.colTotalLkr", "Total (LKR)")}</th>
                      <th style={{ textAlign: "right" }}>{t("admin.colActions", "Actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {todayQueue.map((b) => {
                      const isArriving = b.stay?.checkIn === todayIso;
                      const isPending = String(b.status || "pending").toLowerCase() === "pending";
                      const rooms = (Array.isArray(b.allocatedRooms) ? b.allocatedRooms : [1]).join(", ");
                      return (
                        <tr key={b.id}>
                          <td>
                            <div style={{ fontWeight: 600, color: "#fff" }}>{b.guest?.fullName || "Guest"}</div>
                            <div style={{ fontSize: "0.72rem", color: "var(--color-text-muted)" }}>{b.id}</div>
                          </td>
                          <td>
                            <span className={`pms-move-pill ${isArriving ? "pms-move-pill--in" : "pms-move-pill--out"}`}>
                              {isArriving ? t("admin.checkInLabel", "Check-In") : t("admin.checkOutLabel", "Check-Out")}
                            </span>
                          </td>
                          <td>{t("admin.colCabana", "Cabana")} {rooms}</td>
                          <td>
                            <span className="pms-plan-badge">{b.package?.mealPlan || "BB"}</span>
                          </td>
                          <td style={{ fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>
                            Rs. {Number(b.pricing?.totalPrice ?? 0).toLocaleString()}
                          </td>
                          <td>
                            <div className="pms-row-actions">
                              {isFullAdmin && isPending && (
                                <button
                                  type="button"
                                  className="pms-act-btn pms-act-btn--gold"
                                  onClick={() => onQuickConfirm(b)}
                                >
                                  <CheckCircle2 size={13} /> {t("admin.confirmBtn", "Confirm")}
                                </button>
                              )}
                              {isFullAdmin && (
                                <>
                                  <button
                                    type="button"
                                    className="pms-act-btn"
                                    onClick={() => onAdjustBooking(b)}
                                  >
                                    <SlidersHorizontal size={13} /> {t("admin.editBtn", "Edit")}
                                  </button>
                                  <button
                                    type="button"
                                    className="pms-act-btn pms-act-btn--wa"
                                    onClick={() => onSendStayGuide(b)}
                                    title={t("admin.guideBtn", "Guide")}
                                  >
                                    <MessageCircle size={13} /> {t("admin.guideBtn", "Guide")}
                                  </button>
                                </>
                              )}
                              {!isFullAdmin && (
                                <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{t("admin.viewOnlyLabel", "View only")}</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right Rail: Pending Approvals & Live Alerts */}
        <aside className="pms-cc-rail">
          <section className="pms-panel" style={{ height: "100%" }}>
            <div className="pms-panel-head">
              <div>
                <h2 className="pms-panel-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Bell size={16} color="var(--color-gold)" />
                  <span>{t("admin.pendingApprovals", "Pending Approvals")}</span>
                </h2>
                <p className="pms-panel-sub">{t("admin.reviewLockSub", "Review & lock cabanas immediately")}</p>
              </div>
              <button
                type="button"
                className="pms-link-btn"
                onClick={() => onSelectTab("alerts")}
              >
                <span>{t("admin.inboxBtn", "Inbox")}</span>
                <ArrowRight size={13} />
              </button>
            </div>

            {pendingBookings.length === 0 ? (
              <div className="pms-empty-box">
                <CheckCircle2 size={22} color="#4ade80" style={{ marginBottom: "6px" }} />
                <p>{t("admin.noPendingBookings", "No pending bookings awaiting confirmation.")}</p>
              </div>
            ) : (
              <div className="pms-feed">
                {pendingBookings.map((b) => {
                  const rooms = (Array.isArray(b.allocatedRooms) ? b.allocatedRooms : [1]).join(", ");
                  return (
                    <div key={b.id} className="pms-feed-item">
                      <div className="pms-feed-top">
                        <strong>{b.guest?.fullName || "Guest"}</strong>
                        <span className="pms-feed-price">
                          Rs. {Number(b.pricing?.totalPrice ?? 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="pms-feed-meta">
                        {b.stay?.checkIn} → {b.stay?.checkOut} · {t("admin.colCabana", "Cabana")} {rooms} · {b.package?.mealPlan || "BB"}
                      </div>
                      <div className="pms-feed-actions">
                        {isFullAdmin && (
                          <>
                            <button
                              type="button"
                              className="pms-act-btn pms-act-btn--gold"
                              onClick={() => onQuickConfirm(b)}
                            >
                              <CheckCircle2 size={13} /> {t("admin.approveBtn", "Approve")}
                            </button>
                            <button
                              type="button"
                              className="pms-act-btn"
                              onClick={() => onAdjustBooking(b)}
                            >
                              {t("admin.inspectEditBtn", "Inspect & Edit")}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
