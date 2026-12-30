"use client";

import { useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  CalendarRange,
  Bed,
  Bell,
  TrendingUp,
  Lock,
  Settings,
  Search,
  Plus,
  RefreshCw,
  LogOut,
  Shield,
  Eye,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  Calculator,
  Calendar,
  UtensilsCrossed,
} from "lucide-react";
import LanguageDropdown from "../../components/LanguageDropdown";
import MiniReferenceCalendar from "./MiniReferenceCalendar";
import { useLanguage } from "../../context/LanguageContext";

const NAV_ITEMS = [
  { id: "urban_eats", labelKey: "admin.navUrbanEats", fallback: "Urban Eats Hub", shortKey: "admin.navUrbanEatsShort", shortFallback: "Hub", icon: UtensilsCrossed },
  { id: "command", labelKey: "admin.navCommand", fallback: "Command Center", shortKey: "admin.navCommandShort", shortFallback: "Home", icon: LayoutDashboard },
  { id: "matrix", labelKey: "admin.navMatrix", fallback: "Crew Schedule", shortKey: "admin.navMatrixShort", shortFallback: "Schedule", icon: CalendarRange },
  { id: "bookings", labelKey: "admin.navBookings", fallback: "Events & Orders", shortKey: "admin.navBookingsShort", shortFallback: "Events", icon: Bed },
  { id: "alerts", labelKey: "admin.navAlerts", fallback: "Live Inbox", shortKey: "admin.navAlertsShort", shortFallback: "Inbox", icon: Bell },
  { id: "dashboard", labelKey: "admin.navDashboard", fallback: "Revenue Analytics", shortKey: "admin.navDashboardShort", shortFallback: "Analytics", icon: TrendingUp },
  { id: "bulk", labelKey: "admin.navBulk", fallback: "Blackouts & Shifts", shortKey: "admin.navBulkShort", shortFallback: "Blocks", icon: Lock, fullAdminOnly: true },
  { id: "settings", labelKey: "admin.navSettings", fallback: "Settings", shortKey: "admin.navSettingsShort", shortFallback: "Settings", icon: Settings },
];

const TITLES = {
  urban_eats: { titleKey: "admin.titleUrbanEats", titleFallback: "Urban Eats Hub", subKey: "admin.subUrbanEats", subFallback: "LKR catering quote builder, kitchen portion run sheet & Grab N Go menu/pickup queue" },
  command: { titleKey: "admin.titleCommand", titleFallback: "Command Center", subKey: "admin.subCommand", subFallback: "Today's catering events, crew status & pending approvals" },
  matrix: { titleKey: "admin.titleMatrix", titleFallback: "Crew & Event Schedule", subKey: "admin.subMatrix", subFallback: "Visual timeline across catering crews, Grab N Go & Urban Life add-ons" },
  bookings: { titleKey: "admin.titleBookings", titleFallback: "Events & Orders", subKey: "admin.subBookings", subFallback: "Search, filter, confirm catering bookings & dispatch WhatsApp updates" },
  alerts: { titleKey: "admin.titleAlerts", titleFallback: "Live Inbox", subKey: "admin.subAlerts", subFallback: "Real-time catering inquiries, urgent funeral/short-notice alerts & device approvals" },
  dashboard: { titleKey: "admin.titleDashboard", titleFallback: "Revenue & Sales Analytics", subKey: "admin.subDashboard", subFallback: "LKR revenue trends, pace forecast, exportable CSV reports" },
  bulk: { titleKey: "admin.titleBulk", titleFallback: "Date Blackouts & Inventory", subKey: "admin.subBulk", subFallback: "Block fully booked catering dates across crews" },
  settings: { titleKey: "admin.titleSettings", titleFallback: "Outlets & Account Settings", subKey: "admin.subSettings", subFallback: "Rates, seasonal themes, announcement banner & authorized devices" },
};

export default function AdminShell({
  activeTab,
  onSelectTab,
  isFullAdmin,
  isVisitor = false,
  currentUser,
  unreadNotifCount = 0,
  pendingCount = 0,
  bookingsCount = 0,
  onOpenWalkIn,
  onOpenRateCalculator,
  onOpenCommandPalette,
  onRefresh,
  isRefreshing = false,
  onLogout,
  blockedDates = [],
  bookedData = {},
  reservations = [],
  onSelectBooking,
  onStartWalkInForDate,
  pushSubscribed = false,
  pushBusy = false,
  onTogglePush,
  children,
}) {
  const { t } = useLanguage();
  const [collapsed, setCollapsed] = useState(false);
  const [showCalPopover, setShowCalPopover] = useState(false);
  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.fullAdminOnly && !isFullAdmin) return false;
    if (isVisitor && (item.id === "alerts" || item.id === "settings")) return false;
    return true;
  });
  const currentMeta = TITLES[activeTab] || TITLES.urban_eats;

  return (
    <div className={`pms-shell ${collapsed ? "pms-shell--collapsed" : ""}`}>
      {/* Desktop Persistent Sidebar */}
      <aside className="pms-sidebar" aria-label="Admin navigation">
        <div className="pms-brand">
          <div className="pms-brand-mark" aria-hidden="true">UE</div>
          {!collapsed && (
            <div className="pms-brand-copy">
              <div className="pms-brand-title">Urban Eats</div>
              <div className="pms-brand-sub">{t("admin.resortPms", "Catering & Grab N Go")}</div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? t("admin.expandSidebar", "Expand sidebar") : t("admin.collapseSidebar", "Collapse sidebar")}
            className="pms-collapse-btn"
          >
            {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
        </div>

        <nav className="pms-nav">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const itemLabel = t(item.labelKey, item.fallback);
            const badge =
              item.id === "alerts" && unreadNotifCount > 0
                ? { count: unreadNotifCount, tone: "amber" }
                : item.id === "command" && pendingCount > 0
                ? { count: pendingCount, tone: "amber" }
                : item.id === "bookings" && bookingsCount > 0
                ? { count: bookingsCount, tone: "muted" }
                : null;
            return (
              <button
                key={item.id}
                type="button"
                id={`tab-btn-${item.id}`}
                onClick={() => onSelectTab(item.id)}
                title={collapsed ? itemLabel : undefined}
                className={`pms-nav-item ${isActive ? "active" : ""}`}
              >
                <Icon size={17} className="pms-nav-icon" />
                {!collapsed && <span className="pms-nav-label">{itemLabel}</span>}
                {!collapsed && badge && (
                  <span className={`pms-nav-badge pms-nav-badge--${badge.tone}`}>{badge.count}</span>
                )}
                {collapsed && badge && badge.tone === "amber" && <span className="pms-nav-dot" />}
              </button>
            );
          })}
        </nav>

        <div className="pms-sidebar-foot">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="pms-cmd-trigger"
            title={`${t("admin.quickSearch", "Quick Search")} (Cmd/Ctrl+K)`}
          >
            <Search size={14} />
            {!collapsed && (
              <>
                <span>{t("admin.quickSearch", "Quick Search")}</span>
                <kbd>⌘K</kbd>
              </>
            )}
          </button>

          <Link href="/" target="_blank" rel="noopener noreferrer" className="pms-site-link" title={t("admin.viewLiveSite", "View Live Site")}>
            <ExternalLink size={14} />
            {!collapsed && <span>{t("admin.viewLiveSite", "View Live Site")}</span>}
          </Link>

          <div className="pms-account-box">
            <div className="pms-account-role">
              {isFullAdmin ? <Shield size={14} color="var(--color-gold)" /> : <Eye size={14} color="#38bdf8" />}
              {!collapsed && (
                <div style={{ minWidth: 0 }}>
                  <div className="pms-account-name">{currentUser?.username || "Admin"}</div>
                  <div className="pms-account-tag">
                    {isFullAdmin ? t("admin.roleFullAdmin", "Full Admin") : isVisitor ? t("admin.roleVisitor", "Visitor (Censored)") : t("admin.roleViewOnly", "View Only")}
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onLogout}
              aria-label={t("admin.signOut", "Sign out")}
              title={t("admin.signOut", "Sign out")}
              className="pms-logout-btn"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="pms-main">
        <header className="pms-topbar">
          <div className="pms-topbar-left">
            <h1 className="pms-page-title font-serif">{t(currentMeta.titleKey, currentMeta.titleFallback)}</h1>
            <p className="pms-page-sub">{t(currentMeta.subKey, currentMeta.subFallback)}</p>
          </div>

          <div className="pms-topbar-right">
            <div className="pms-topbar-actions">
              <button
                type="button"
                onClick={onOpenCommandPalette}
                className="pms-search-pill"
                aria-label={t("admin.quickSearch", "Quick Search")}
              >
                <Search size={14} />
                <span>{isVisitor ? t("admin.searchVisitorPlaceholder", "Search IDs, cabanas…") : t("admin.searchGuestsPlaceholder", "Search guests, IDs, cabanas…")}</span>
                <kbd>⌘K</kbd>
              </button>

              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                className="pms-icon-btn"
                title={t("admin.refreshLiveData", "Refresh live data")}
                aria-label={t("admin.refreshLiveData", "Refresh live data")}
              >
                <RefreshCw size={15} className={isRefreshing ? "pms-spin" : ""} />
              </button>

              {!isVisitor && onTogglePush && (
                <button
                  type="button"
                  onClick={onTogglePush}
                  disabled={pushBusy}
                  className="pms-icon-btn"
                  title={
                    pushSubscribed
                      ? t("admin.pushActiveTitle", "Phone push alerts active (tap to mute)")
                      : t("admin.pushEnableTitle", "Enable instant push notifications on this phone")
                  }
                  aria-label={
                    pushSubscribed
                      ? t("admin.pushActiveTitle", "Phone push alerts active (tap to mute)")
                      : t("admin.pushEnableTitle", "Enable instant push notifications on this phone")
                  }
                  style={
                    pushSubscribed
                      ? {
                          borderColor: "rgba(74, 222, 128, 0.55)",
                          background: "rgba(34, 197, 94, 0.16)",
                          color: "#4ade80",
                        }
                      : {
                          borderColor: "rgba(226, 185, 112, 0.45)",
                          color: "var(--color-gold)",
                        }
                  }
                >
                  <Bell size={15} />
                </button>
              )}

              <LanguageDropdown compact />

              <div className="pms-cal-popover-wrap">
                <button
                  type="button"
                  onClick={() => setShowCalPopover((prev) => !prev)}
                  className="pms-icon-btn"
                  title={t("admin.referenceCalendar", "Reference calendar")}
                  aria-label={t("admin.referenceCalendar", "Reference calendar")}
                >
                  <Calendar size={15} />
                </button>
                {showCalPopover && (
                  <div className="pms-cal-popover">
                    <MiniReferenceCalendar
                      blockedDates={blockedDates}
                      bookedData={bookedData}
                      reservations={reservations}
                      isFullAdmin={isFullAdmin}
                      onSelectBooking={(b) => {
                        setShowCalPopover(false);
                        onSelectBooking?.(b);
                      }}
                      onStartWalkInForDate={(cabanaId, dateIso) => {
                        setShowCalPopover(false);
                        onStartWalkInForDate?.(cabanaId, dateIso);
                      }}
                    />
                  </div>
                )}
              </div>

              {onOpenRateCalculator && (
                <button
                  type="button"
                  onClick={onOpenRateCalculator}
                  className="btn-outline pms-new-walkin-btn"
                  title={t("admin.calcRatesTitle", "Calculate cabana rates & copy guest cost breakdown")}
                >
                  <Calculator size={15} />
                  <span>{t("admin.calcRatesBtn", "Calculations / Rates")}</span>
                </button>
              )}

              {isFullAdmin && (
                <button
                  type="button"
                  onClick={onOpenWalkIn}
                  className="btn-gold pms-new-walkin-btn"
                >
                  <Plus size={15} />
                  <span>{t("admin.newWalkIn", "Manual Booking")}</span>
                </button>
              )}
            </div>

            <MiniReferenceCalendar
              className="pms-mini-cal--inline"
              blockedDates={blockedDates}
              bookedData={bookedData}
              reservations={reservations}
              isFullAdmin={isFullAdmin}
              onSelectBooking={onSelectBooking}
              onStartWalkInForDate={onStartWalkInForDate}
            />
          </div>
        </header>

        <div className="pms-content">{children}</div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="pms-mobile-nav" aria-label="Mobile admin navigation">
        {visibleItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`pms-mobile-nav-btn ${isActive ? "active" : ""}`}
            >
              <Icon size={18} />
              <span>{t(item.shortKey, item.shortFallback)}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onSelectTab("settings")}
          className={`pms-mobile-nav-btn ${activeTab === "settings" || activeTab === "bulk" ? "active" : ""}`}
        >
          <Settings size={18} />
          <span>{t("admin.navMore", "More")}</span>
        </button>
      </nav>
    </div>
  );
}
