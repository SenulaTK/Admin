"use client";

import { useMemo, useState } from "react";
import {
  TrendingUp,
  BarChart3,
  PieChart,
  Award,
  Wallet,
  Download,
  AlertTriangle,
  CheckCircle2,
  Info,
  Percent,
  Calendar,
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { computeAnalyticsOverview, buildBookingsCsv } from "../../utils/adminAnalytics";

function fmtRs(n) {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return `Rs. ${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `Rs. ${(v / 1_000).toFixed(0)}K`;
  return `Rs. ${v.toLocaleString()}`;
}

function fmtRsFull(n) {
  return `Rs. ${Math.round(Number(n) || 0).toLocaleString()}`;
}

export default function RevenueDashboard({ reservations = [], bookedData = {}, onNavigateInsight = null }) {
  const { t } = useLanguage();
  const [range, setRange] = useState(6);

  const overview = useMemo(
    () => computeAnalyticsOverview(reservations, bookedData, { rangeMonths: range }),
    [reservations, bookedData, range]
  );

  const { timeline, kpis, weekdayVsWeekend, cabanaLeaderboard, mealPlanMix, channelMix, gmInsights } = overview;

  const maxRev = Math.max(1, ...timeline.map((m) => m.revenue));
  const maxRoomRev = Math.max(1, ...cabanaLeaderboard.map((r) => r.revenue));
  const totalChannelRev = channelMix.website.revenue + channelMix.admin_manual.revenue;
  const webPct = totalChannelRev > 0 ? Math.round((channelMix.website.revenue / totalChannelRev) * 100) : 0;

  const handleExportCsv = () => {
    const csv = buildBookingsCsv(reservations);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `property-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kpiCards = [
    {
      icon: <Wallet size={15} />,
      label: t("admin.dashMonthRev", "This Month Revenue"),
      value: fmtRsFull(kpis.thisMonthRevenue),
      delta: kpis.revenueDeltaPct,
      sub: `${t("admin.bookedPace60d", "60-day booked pace")}: ${fmtRs(kpis.forward60Revenue)}`,
    },
    {
      icon: <BarChart3 size={15} />,
      label: t("admin.occupancyRate", "Occupancy Rate"),
      value: `${kpis.occupancyPct}%`,
      delta: kpis.occupancyDeltaPct,
      sub: `${t("admin.next60dPace", "Next 60d pace")}: ${kpis.forward60OccupancyPct}%`,
    },
    {
      icon: <TrendingUp size={15} />,
      label: t("admin.revparLabel", "RevPAR"),
      value: fmtRsFull(kpis.revpar),
      delta: kpis.revparDeltaPct,
      sub: t("admin.revparSub", "Revenue per available cabana-night"),
    },
    {
      icon: <Calendar size={15} />,
      label: t("admin.adrLabel", "Avg Daily Rate (ADR)"),
      value: fmtRsFull(kpis.adr),
      delta: null,
      sub: `ALOS ${kpis.avgLengthOfStay}N · Lead ${kpis.avgLeadTimeDays}d`,
    },
    {
      icon: <Percent size={15} />,
      label: t("admin.cancellationRate", "Cancellation Rate"),
      value: `${kpis.cancellationRate}%`,
      delta: null,
      sub: `${kpis.cancelledCount} ${t("admin.cancelledWord", "cancelled")} · ${kpis.discountLeakagePct}% ${t("admin.discLeakage", "disc. leakage")}`,
    },
  ];

  // SVG Occupancy Trend Polyline coordinates across timeline
  const linePoints = timeline
    .map((m, idx) => {
      const x = timeline.length > 1 ? (idx / (timeline.length - 1)) * 100 : 50;
      const y = 100 - Math.min(100, Math.max(0, m.occupancy));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="pms-analytics">
      {/* Header Toolbar */}
      <div className="pms-panel-head" style={{ marginBottom: "1rem" }}>
        <div>
          <h2 className="pms-panel-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <TrendingUp size={18} color="var(--color-gold)" />
            <span>{t("admin.dashTitle", "Revenue & Yield Intelligence")}</span>
          </h2>
          <p className="pms-panel-sub">
            {kpis.activeCount} {t("admin.activeStaysWord", "active stays")} · {fmtRsFull(kpis.totalRevenue)} {t("admin.realizedBooked", "realized & booked")}
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <div className="admin-segment">
            {[3, 6, 12].map((n) => (
              <button key={n} type="button" className={range === n ? "active" : ""} onClick={() => setRange(n)}>
                {n}M
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-gold"
            style={{ padding: "0.48rem 0.95rem", fontSize: "0.78rem" }}
          >
            <Download size={14} />
            <span>{t("admin.exportCsv", "Export CSV")}</span>
          </button>
        </div>
      </div>

      {/* 5 Executive KPI Cards */}
      <div className="pms-kpi-grid pms-kpi-grid--5">
        {kpiCards.map((k) => (
          <div key={k.label} className="pms-kpi-card pms-kpi-card--static">
            <div className="pms-kpi-head">
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <span style={{ color: "var(--color-gold)" }}>{k.icon}</span>
                {k.label}
              </span>
              {k.delta !== null && (
                <span className={`pms-delta-pill ${k.delta >= 0 ? "is-up" : "is-down"}`}>
                  {k.delta >= 0 ? `+${k.delta}%` : `${k.delta}%`}
                </span>
              )}
            </div>
            <div className="pms-kpi-val" style={{ fontSize: "1.45rem" }}>{k.value}</div>
            <div className="pms-kpi-sub">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Middle Row: 65% Revenue & Pace Forecast Chart / 35% Actionable GM Insights */}
      <div className="pms-an-mid">
        <section className="pms-panel">
          <div className="pms-panel-head" style={{ marginBottom: "1rem" }}>
            <div>
              <h3 className="pms-panel-title">{t("admin.monthlyRevTitle", "Monthly Revenue & 60-Day Pace Forecast")}</h3>
              <p className="pms-panel-sub">{t("admin.monthlyRevSub", "Solid gold = realized · Dashed gold = confirmed forecast · Green line = occupancy %")}</p>
            </div>
          </div>

          <div className="pms-chart-stage">
            {/* Occupancy overlay SVG line */}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pms-chart-line" aria-hidden="true">
              <polyline
                fill="none"
                stroke="#4ade80"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={linePoints}
              />
            </svg>

            <div className="pms-chart-bars">
              {timeline.map((m) => {
                const h = Math.max(m.revenue > 0 ? 8 : 2, Math.round((m.revenue / maxRev) * 100));
                return (
                  <div
                    key={m.key}
                    className="pms-chart-col"
                    title={`${m.label}: ${fmtRsFull(m.revenue)} · ${m.occupancy}% occ · RevPAR ${fmtRs(m.revpar)}`}
                  >
                    <div className="pms-chart-val">{m.revenue > 0 ? fmtRs(m.revenue) : "—"}</div>
                    <div className="pms-chart-bar-wrap">
                      <div
                        className={`pms-chart-bar ${m.isFuture ? "is-future" : ""} ${m.isCurrent ? "is-current" : ""}`}
                        style={{ height: `${h}%` }}
                      />
                    </div>
                    <div className={`pms-chart-label ${m.isCurrent ? "is-current" : ""}`}>{m.label}</div>
                    <div className="pms-chart-occ">{m.occupancy}%</div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="pms-panel">
          <div className="pms-panel-head" style={{ marginBottom: "0.9rem" }}>
            <div>
              <h3 className="pms-panel-title">{t("admin.gmInsightsTitle", "Actionable GM Insights")}</h3>
              <p className="pms-panel-sub">{t("admin.gmInsightsSub", "Live operational signals")}</p>
            </div>
          </div>

          {gmInsights.length === 0 ? (
            <div className="pms-empty-box">{t("admin.gmInsightsEmpty", "Add bookings to unlock automated yield insights.")}</div>
          ) : (
            <div className="pms-insights-list">
              {gmInsights.map((ins) => (
                <button
                  key={ins.id}
                  type="button"
                  className={`pms-insight-card pms-insight-card--${ins.severity}`}
                  onClick={() => onNavigateInsight && onNavigateInsight(ins)}
                >
                  <div className="pms-insight-icon">
                    {ins.severity === "warning" ? (
                      <AlertTriangle size={15} color="#fbbf24" />
                    ) : ins.severity === "positive" ? (
                      <CheckCircle2 size={15} color="#4ade80" />
                    ) : (
                      <Info size={15} color="#38bdf8" />
                    )}
                  </div>
                  <div style={{ textAlign: "left" }}>
                    <div className="pms-insight-title">{ins.title}</div>
                    <div className="pms-insight-detail">{ins.detail}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Row: Weekday vs Weekend | Cabana Leaderboard | Meal Plan & Channel Mix */}
      <div className="pms-an-bot">
        <section className="pms-panel">
          <h3 className="pms-panel-title" style={{ marginBottom: "0.9rem" }}>
            {t("admin.weekdayVsWeekendTitle", "Weekday vs. Weekend Yield (Next 14d)")}
          </h3>
          <div className="pms-split-bars">
            <div>
              <div className="pms-split-row">
                <span>{t("admin.midWeekLabel", "Mon–Thu (Mid-Week)")}</span>
                <strong>
                  {weekdayVsWeekend.next14WeekdayOccupancyPct}% · ADR {fmtRs(weekdayVsWeekend.weekdayAdr)}
                </strong>
              </div>
              <div className="pms-bar-track">
                <div
                  className="pms-bar-fill pms-bar-fill--sky"
                  style={{ width: `${weekdayVsWeekend.next14WeekdayOccupancyPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="pms-split-row">
                <span>{t("admin.weekendLabel", "Fri–Sun (Weekend)")}</span>
                <strong>
                  {weekdayVsWeekend.next14WeekendOccupancyPct}% · ADR {fmtRs(weekdayVsWeekend.weekendAdr)}
                </strong>
              </div>
              <div className="pms-bar-track">
                <div
                  className="pms-bar-fill pms-bar-fill--gold"
                  style={{ width: `${weekdayVsWeekend.next14WeekendOccupancyPct}%` }}
                />
              </div>
            </div>

            <div className="pms-split-note">
              {weekdayVsWeekend.next14WeekdayOpenNights} {t("admin.openMidWeekNights", "open mid-week cabana-nights available over the next 2 weeks.")}
            </div>
          </div>
        </section>

        <section className="pms-panel">
          <h3 className="pms-panel-title" style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "0.9rem" }}>
            <Award size={16} color="var(--color-gold)" /> {t("admin.cabanaLeaderboardTitle", "Cabana Leaderboard (1–6)")}
          </h3>
          <div className="pms-leader-list">
            {cabanaLeaderboard.map((r) => (
              <div key={r.id} className="pms-leader-row">
                <div className="pms-split-row">
                  <span>
                    <strong style={{ color: "#fff" }}>{r.name}</strong>{" "}
                    <small style={{ color: "var(--color-text-muted)" }}>({r.nights}N)</small>
                  </span>
                  <strong style={{ color: "var(--color-gold)" }}>{fmtRs(r.revenue)}</strong>
                </div>
                <div className="pms-bar-track">
                  <div
                    className="pms-bar-fill pms-bar-fill--gold"
                    style={{ width: `${Math.max(4, Math.round((r.revenue / maxRoomRev) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="pms-panel">
          <h3 className="pms-panel-title" style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "0.9rem" }}>
            <PieChart size={16} color="var(--color-gold)" /> {t("admin.mealPlanMixTitle", "Meal Plan & Channel Mix")}
          </h3>

          <div className="pms-split-row" style={{ marginBottom: "6px" }}>
            <span>{t("admin.directWebsite", "Direct Website")} ({webPct}%)</span>
            <span>{t("admin.walkInAdmin", "Walk-In / Admin")} ({totalChannelRev > 0 ? 100 - webPct : 0}%)</span>
          </div>
          <div className="pms-dual-bar">
            <div style={{ width: `${webPct}%`, background: "var(--color-gold)" }} />
            <div style={{ width: `${totalChannelRev > 0 ? 100 - webPct : 0}%`, background: "#38bdf8" }} />
          </div>

          <div className="pms-meal-grid">
            {["RO", "BB", "HB", "FB"].map((mp) => (
              <div key={mp} className="pms-meal-tile">
                <span className="pms-plan-badge">{mp}</span>
                <strong>{mealPlanMix[mp]?.count || 0} {t("admin.staysWord", "stays")}</strong>
                <small>{fmtRs(mealPlanMix[mp]?.revenue || 0)}</small>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
