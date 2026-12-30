"use client";

import { ALL_CABANA_IDS, CABANA_SHORT_TYPES, isoDate } from "../_lib/cabanas";
import { isBookingStayCompleted } from "../_lib/guestMessages";
import { Ban, Bed, Calculator, Check, Clock, Compass, MessageCircle, Plus, Printer, RefreshCw, Search, Send, Star, Trash2, X } from "lucide-react";

export default function BookingsTab({
  activeTab,
  assigningBookingId,
  assigningRoomMode,
  assigningRoomsDraft,
  assigningSwapSource,
  bookingSearch,
  bookingsLoadError,
  dateFrom,
  dateTo,
  fetchDatesAndBookings,
  filteredBookings,
  filteredTotalValue,
  formatBookingCabanaLines,
  getOccupiedRoomsByOtherBookings,
  handleBookingStatusChange,
  handleBulkStatusChange,
  handleDeleteBookingRecord,
  handleSaveBookingRooms,
  isBulkUpdating,
  isFullAdmin,
  isSavingRoomAssignment,
  onOpenRateCalculator,
  openConfirmationModal,
  openEditStayModal,
  openGoogleReviewModal,
  openGuestGuideModal,
  openInquiryNoteModal,
  pageSize,
  pagedBookings,
  safePage,
  selectedBookingIds,
  setAssigningBookingId,
  setAssigningRoomMode,
  setAssigningRoomsDraft,
  setAssigningSwapSource,
  setBookingSearch,
  setDateFrom,
  setDateTo,
  setPage,
  setPageSize,
  setSelectedBookingIds,
  setShowManualModal,
  setSortBy,
  setStatusFilter,
  setVoucherBooking,
  sortBy,
  statusFilter,
  t,
  totalPages,
}) {
  return (activeTab === "bookings" && (
            <div
              id="structured-bookings-directory"
              className="glass-panel"
              style={{ padding: "2rem", borderRadius: "20px", border: "1px solid var(--border-gold)" }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "1.2rem" }}>
                <div>
                  <h3 style={{ fontSize: "1.25rem", color: "#fff", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                    <Bed size={20} color="var(--color-gold)" />
                    <span>{t("admin.directoryTitle", "Structured Reservations Directory")} ({filteredBookings.length})</span>
                  </h3>
                  <p style={{ color: "var(--color-text-muted)", fontSize: "0.82rem", margin: "4px 0 0 0" }}>
                    {t("admin.directoryDesc", "Search specific bookings by ID, manage reservations, send WhatsApp confirmations, or print check-in bills.")}
                    {filteredBookings.length > 0 && (
                      <> {t("admin.filteredValue", "Filtered value:")} <strong style={{ color: "var(--color-gold)" }}>Rs. {filteredTotalValue.toLocaleString()}</strong></>
                    )}
                  </p>
                </div>

                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => fetchDatesAndBookings(null, true)}
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid var(--border-glass)",
                      color: "#fff",
                      borderRadius: "8px",
                      padding: "0.55rem 0.9rem",
                      fontSize: "0.8rem",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <RefreshCw size={14} />
                    <span>{t("admin.refresh", "Refresh")}</span>
                  </button>
                  {onOpenRateCalculator && (
                    <button
                      type="button"
                      onClick={onOpenRateCalculator}
                      className="btn-outline"
                      style={{ padding: "0.6rem 1rem", fontSize: "0.8rem", display: "inline-flex", alignItems: "center", gap: "6px" }}
                    >
                      <Calculator size={15} />
                      <span>{t("admin.calculationsRates", "Calculations / Rates")}</span>
                    </button>
                  )}
                  {isFullAdmin && (
                    <button
                      type="button"
                      onClick={() => setShowManualModal(true)}
                      className="btn-gold"
                      style={{ padding: "0.6rem 1.1rem", fontSize: "0.8rem" }}
                    >
                      <Plus size={15} />
                      <span>{t("admin.addWalkIn", "Add Walk-In / Phone Booking")}</span>
                    </button>
                  )}
                </div>
              </div>

              {bookingsLoadError && (
                <div
                  style={{
                    marginBottom: "1rem",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    background: "rgba(239, 68, 68, 0.14)",
                    border: "1px solid rgba(239, 68, 68, 0.35)",
                    color: "#fca5a5",
                    fontSize: "0.83rem",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <span>⚠️ {bookingsLoadError}</span>
                  <button
                    type="button"
                    onClick={() => fetchDatesAndBookings(null, true)}
                    style={{
                      background: "rgba(239,68,68,0.25)",
                      border: "1px solid rgba(239,68,68,0.5)",
                      color: "#fff",
                      borderRadius: "6px",
                      padding: "4px 10px",
                      fontSize: "0.75rem",
                      cursor: "pointer",
                    }}
                  >
                    {t("admin.retry", "Retry")}
                  </button>
                </div>
              )}

              {/* Search & Filter Bar */}
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "1.2rem", alignItems: "center" }}>
                <div style={{ position: "relative", flex: "1 1 280px" }}>
                  <Search size={15} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-gold)" }} />
                  <input
                    type="search"
                    name="admin-booking-directory-search"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    data-1p-ignore="true"
                    data-lpignore="true"
                    data-bwignore="true"
                    readOnly
                    onFocus={(e) => e.currentTarget.removeAttribute("readonly")}
                    onBlur={(e) => {
                      if (!e.currentTarget.value) e.currentTarget.setAttribute("readonly", "readonly");
                    }}
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder={t("admin.searchPlaceholderDir", "Search by Booking ID (e.g. PRR-2026-...), name, phone...")}
                    style={{
                      width: "100%",
                      background: "#0c1d15",
                      border: "1px solid var(--border-glass)",
                      borderRadius: "10px",
                      padding: "0.65rem 2.2rem 0.65rem 2.2rem",
                      color: "#fff",
                      fontSize: "0.85rem",
                    }}
                  />
                  {bookingSearch && (
                    <button
                      type="button"
                      onClick={() => setBookingSearch("")}
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        background: "transparent",
                        border: "none",
                        color: "var(--color-text-muted)",
                        cursor: "pointer",
                      }}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {[
                    { id: "all", label: t("admin.statusAll", "All") },
                    { id: "pending", label: t("admin.statusPending", "Pending") },
                    { id: "confirmed", label: t("admin.statusConfirmed", "Confirmed") },
                    { id: "completed", label: t("admin.statusCompleted", "Completed") },
                    { id: "cancelled", label: t("admin.statusCancelled", "Cancelled") },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "8px",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        cursor: "pointer",
                        border: statusFilter === tab.id ? "1px solid var(--color-gold)" : "1px solid var(--border-glass)",
                        background: statusFilter === tab.id ? "rgba(226, 185, 112, 0.2)" : "rgba(255,255,255,0.03)",
                        color: statusFilter === tab.id ? "var(--color-gold)" : "var(--color-text-muted)",
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sort & Date-Range Filters */}
              <div className="admin-filter-row" style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "1.2rem", alignItems: "center" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.78rem", color: "var(--color-text-muted)", flex: "0 1 auto" }}>
                  {t("admin.sortLabel", "Sort")}
                  <select id="bookings-sort" className="admin-input" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                    <option value="checkin_desc">{t("admin.sortCheckinDesc", "Check-in (newest first)")}</option>
                    <option value="checkin_asc">{t("admin.sortCheckinAsc", "Check-in (soonest first)")}</option>
                    <option value="created_desc">{t("admin.sortCreatedDesc", "Recently created")}</option>
                    <option value="price_desc">{t("admin.sortPriceDesc", "Price (high → low)")}</option>
                    <option value="price_asc">{t("admin.sortPriceAsc", "Price (low → high)")}</option>
                    <option value="name_asc">{t("admin.sortNameAsc", "Guest name (A → Z)")}</option>
                  </select>
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.78rem", color: "var(--color-text-muted)", flex: "0 1 auto" }}>
                  {t("admin.fromLabel", "From")}
                  <input id="bookings-date-from" type="date" className="admin-input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.78rem", color: "var(--color-text-muted)", flex: "0 1 auto" }}>
                  {t("admin.toLabel", "To")}
                  <input id="bookings-date-to" type="date" className="admin-input" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} />
                </label>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {[
                    { id: "today", label: t("admin.today", "Today"), from: 0, to: 0 },
                    { id: "week", label: t("admin.next7d", "Next 7d"), from: 0, to: 7 },
                    { id: "month", label: t("admin.next30d", "Next 30d"), from: 0, to: 30 },
                  ].map((p) => (
                    <button
                      key={p.id}
                      id={`bookings-preset-${p.id}`}
                      type="button"
                      className="admin-pill-btn"
                      onClick={() => {
                        setDateFrom(isoDate(new Date(Date.now() + p.from * 86400000)));
                        setDateTo(isoDate(new Date(Date.now() + p.to * 86400000)));
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                  {(dateFrom || dateTo) && (
                    <button id="bookings-clear-dates" type="button" className="admin-pill-btn" onClick={() => { setDateFrom(""); setDateTo(""); }}>
                      <X size={12} /> {t("admin.clearDates", "Clear dates")}
                    </button>
                  )}
                </div>
              </div>

              {/* Bulk Booking Range / Multi-Select Management Bar */}
              {isFullAdmin && filteredBookings.length > 0 && (
                <div
                  style={{
                    background: selectedBookingIds.length > 0 ? "rgba(226, 185, 112, 0.12)" : "rgba(255,255,255,0.03)",
                    border: selectedBookingIds.length > 0 ? "1px solid var(--border-gold)" : "1px solid var(--border-glass)",
                    borderRadius: "12px",
                    padding: "10px 14px",
                    marginBottom: "12px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                    transition: "all 0.2s ease",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "0.82rem", fontWeight: 600, color: "#fff" }}>
                      <input
                        type="checkbox"
                        checked={pagedBookings.length > 0 && pagedBookings.every((b) => selectedBookingIds.includes(b.id))}
                        onChange={(e) => {
                          const pageIds = pagedBookings.map((b) => b.id);
                          if (e.target.checked) {
                            setSelectedBookingIds((prev) => Array.from(new Set([...prev, ...pageIds])));
                          } else {
                            setSelectedBookingIds((prev) => prev.filter((id) => !pageIds.includes(id)));
                          }
                        }}
                        style={{ cursor: "pointer", width: 16, height: 16 }}
                      />
                      <span>{t("admin.selectPage", "Select Page")} ({pagedBookings.length})</span>
                    </label>

                    {filteredBookings.length > pagedBookings.length && (
                      <button
                        type="button"
                        onClick={() => setSelectedBookingIds(filteredBookings.map((b) => b.id))}
                        className="admin-pill-btn"
                        style={{ fontSize: "0.74rem", padding: "3px 8px" }}
                      >
                        {t("admin.selectAllFiltered", "Select All Filtered")} ({filteredBookings.length})
                      </button>
                    )}

                    {selectedBookingIds.length > 0 && (
                      <span style={{ fontSize: "0.78rem", color: "var(--color-gold)", fontWeight: 700 }}>
                        {selectedBookingIds.length} ✓
                      </span>
                    )}
                  </div>

                  {selectedBookingIds.length > 0 && (
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginRight: "2px" }}>
                        {t("admin.switchSelected", "Switch Selected:")}
                      </span>
                      <button
                        type="button"
                        disabled={isBulkUpdating}
                        onClick={() => handleBulkStatusChange("pending")}
                        style={{
                          background: "rgba(226, 185, 112, 0.2)",
                          border: "1px solid rgba(226, 185, 112, 0.5)",
                          color: "var(--color-gold)",
                          borderRadius: "6px",
                          padding: "4px 10px",
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          cursor: isBulkUpdating ? "wait" : "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <Clock size={12} />
                        <span>{t("admin.statusPending", "Pending")}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBulkUpdating}
                        onClick={() => handleBulkStatusChange("confirmed")}
                        style={{
                          background: "rgba(34, 197, 94, 0.2)",
                          border: "1px solid rgba(34, 197, 94, 0.5)",
                          color: "#4ade80",
                          borderRadius: "6px",
                          padding: "4px 10px",
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          cursor: isBulkUpdating ? "wait" : "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <Check size={12} />
                        <span>{t("admin.statusConfirmed", "Confirmed")}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBulkUpdating}
                        onClick={() => handleBulkStatusChange("cancelled")}
                        style={{
                          background: "rgba(239, 68, 68, 0.15)",
                          border: "1px solid rgba(239, 68, 68, 0.4)",
                          color: "#fca5a5",
                          borderRadius: "6px",
                          padding: "4px 10px",
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          cursor: isBulkUpdating ? "wait" : "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <Ban size={12} />
                        <span>{t("admin.statusCancelled", "Cancelled")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedBookingIds([])}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "var(--color-text-muted)",
                          fontSize: "0.76rem",
                          cursor: "pointer",
                          marginLeft: "4px",
                        }}
                      >
                        {t("admin.clear", "Clear")}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {filteredBookings.length === 0 ? (
                <div style={{ textAlign: "center", padding: "2rem", background: "rgba(0,0,0,0.2)", borderRadius: "14px", border: "1px dashed rgba(255,255,255,0.1)" }}>
                  <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem", margin: 0 }}>
                    {t("admin.noReservations", "No matching structured reservations found. New website bookings or manual entries will appear here automatically.")}
                  </p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {pagedBookings.map((b) => {
                    const isConfirmed = b.status === "confirmed";
                    const isCancelled = b.status === "cancelled";
                    const isCompleted = b.status === "completed";

                    return (
                      <div
                        key={b.id}
                        className="admin-virtual-card"
                        style={{
                          background: isCancelled
                            ? "rgba(239, 68, 68, 0.05)"
                            : isCompleted
                            ? "rgba(56, 189, 248, 0.07)"
                            : isConfirmed
                            ? "rgba(34, 197, 94, 0.08)"
                            : "rgba(255,255,255,0.03)",
                          border: isCancelled
                            ? "1px solid rgba(239, 68, 68, 0.25)"
                            : isCompleted
                            ? "1px solid rgba(56, 189, 248, 0.35)"
                            : isConfirmed
                            ? "1px solid rgba(34, 197, 94, 0.35)"
                            : "1px solid rgba(226, 185, 112, 0.3)",
                          borderRadius: "14px",
                          padding: "16px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          flexWrap: "wrap",
                          gap: "14px",
                        }}
                      >
                        <div style={{ flex: "1 1 320px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" }}>
                            {isFullAdmin && (
                              <input
                                type="checkbox"
                                checked={selectedBookingIds.includes(b.id)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedBookingIds((prev) => [...prev, b.id]);
                                  } else {
                                    setSelectedBookingIds((prev) => prev.filter((id) => id !== b.id));
                                  }
                                }}
                                style={{ cursor: "pointer", width: 16, height: 16, accentColor: "var(--color-gold)" }}
                              />
                            )}
                            <strong style={{ color: "var(--color-gold)", fontSize: "0.95rem" }}>{b.id}</strong>
                            <span
                              style={{
                                fontSize: "0.7rem",
                                fontWeight: 700,
                                textTransform: "uppercase",
                                padding: "2px 8px",
                                borderRadius: "999px",
                                background: isCancelled
                                  ? "rgba(239, 68, 68, 0.2)"
                                  : isConfirmed
                                  ? "rgba(34, 197, 94, 0.2)"
                                  : isCompleted
                                  ? "rgba(56, 189, 248, 0.2)"
                                  : "rgba(226, 185, 112, 0.2)",
                                color: isCancelled
                                  ? "#fca5a5"
                                  : isConfirmed
                                  ? "#4ade80"
                                  : isCompleted
                                  ? "#38bdf8"
                                  : "var(--color-gold)",
                              }}
                            >
                              {b.status === "confirmed"
                                ? t("admin.statusConfirmed", "confirmed")
                                : b.status === "cancelled"
                                ? t("admin.statusCancelled", "cancelled")
                                : b.status === "completed"
                                ? t("admin.statusCompleted", "completed")
                                : t("admin.statusPending", "pending")}
                            </span>
                            <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
                              • {b.source === "admin_manual" ? t("admin.sourceManual", "Manual / Walk-in") : t("admin.sourceWebsite", "Website Engine")}
                            </span>
                          </div>

                          <div style={{ fontSize: "1.05rem", fontWeight: 600, color: "#fff", marginBottom: "4px" }}>
                            {b.guest?.fullName}{" "}
                            <a href={`tel:${b.guest?.phone}`} style={{ color: "#4ade80", fontSize: "0.88rem", textDecoration: "none", fontWeight: 500 }}>
                              ({b.guest?.phone})
                            </a>
                          </div>

                          <div style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", marginTop: "6px" }}>
                            <span>📅 <strong>{t("admin.stayLabel", "Stay:")}</strong> {b.stay?.checkIn} ➔ {b.stay?.checkOut} ({b.stay?.nights || 1}N)</span>
                            <span>⛺ <strong>{t("admin.cabanasLabel", "Cabana(s):")}</strong> {formatBookingCabanaLines(b).length}</span>
                            <span>👥 <strong>{t("admin.paxLabel", "Pax:")}</strong> {b.stay?.totalPax || 2}</span>
                            <span>🍽️ <strong>{t("admin.planLabel", "Plan:")}</strong> {b.package?.mealPlan || "BB"}{b.package?.extraOption === "BBQ" ? " + BBQ" : ""}</span>
                            <span style={{ color: "var(--color-gold)", fontWeight: 700 }}>
                              💰 Rs. {Number(b.pricing?.totalPrice || 0).toLocaleString()} LKR
                            </span>
                            {isFullAdmin && (
                              <button
                                type="button"
                                onClick={() => openEditStayModal(b)}
                                style={{
                                  background: "rgba(226, 185, 112, 0.16)",
                                  border: "1px solid var(--border-gold)",
                                  color: "var(--color-gold)",
                                  borderRadius: "6px",
                                  padding: "3px 10px",
                                  fontSize: "0.75rem",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "5px",
                                }}
                                title={t("admin.editBtn", "Edit")}
                              >
                                <Bed size={12} />
                                <span>{t("admin.editBtn", "Edit")}</span>
                              </button>
                            )}
                          </div>

                          <div
                            style={{
                              fontSize: "0.8rem",
                              color: "#e2e8f0",
                              marginTop: "6px",
                              background: "rgba(255,255,255,0.03)",
                              border: "1px solid rgba(255,255,255,0.08)",
                              borderRadius: "8px",
                              padding: "8px 10px",
                              lineHeight: 1.5,
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "4px" }}>
                              <div>
                                <span style={{ color: "var(--color-gold)", fontWeight: 700 }}>
                                  {t("admin.cabanasLabel", "Cabana(s):")} {formatBookingCabanaLines(b).length}
                                </span>
                                <span style={{ marginLeft: "8px", fontSize: "0.75rem", color: "#4ade80", background: "rgba(34, 197, 94, 0.14)", border: "1px solid rgba(34, 197, 94, 0.35)", padding: "1px 8px", borderRadius: "999px", fontWeight: 600 }}>
                                  {t("admin.assignedUnits", "Assigned Physical Unit(s):")} {(b.allocatedRooms || [1]).map((r) => `${t("admin.roomWord", "Cabana")} ${r}`).join(", ")}
                                </span>
                              </div>
                              {isFullAdmin && b.status !== "cancelled" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (assigningBookingId === b.id) {
                                      setAssigningBookingId(null);
                                      setAssigningSwapSource(null);
                                    } else {
                                      setAssigningBookingId(b.id);
                                      setAssigningRoomMode("change");
                                      setAssigningSwapSource(null);
                                      setAssigningRoomsDraft(
                                        Array.isArray(b.allocatedRooms) && b.allocatedRooms.length > 0
                                          ? b.allocatedRooms.map(Number)
                                          : [1]
                                      );
                                    }
                                  }}
                                  style={{
                                    background: assigningBookingId === b.id ? "rgba(226, 185, 112, 0.25)" : "rgba(226, 185, 112, 0.12)",
                                    border: "1px solid var(--border-gold)",
                                    color: "var(--color-gold)",
                                    borderRadius: "6px",
                                    padding: "3px 10px",
                                    fontSize: "0.74rem",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                  }}
                                >
                                  <Bed size={12} />
                                  <span>{assigningBookingId === b.id ? t("admin.closeSelectorBtn", "Close Room Selector") : t("admin.assignCabanasBtn", "Assign Cabana(s)")}</span>
                                </button>
                              )}
                            </div>
                            {formatBookingCabanaLines(b).map((line, lineIdx) => (
                              <div key={lineIdx}>{line}</div>
                            ))}

                            {/* Inline Owner Cabana Assignment Panel (Cabana 1..6) */}
                            {isFullAdmin && assigningBookingId === b.id && (() => {
                              const occupiedByOthers = getOccupiedRoomsByOtherBookings(b);
                              return (
                                <div
                                  style={{
                                    marginTop: "10px",
                                    paddingTop: "10px",
                                    borderTop: "1px dashed rgba(226, 185, 112, 0.35)",
                                  }}
                                >
                                  <div className="admin-room-tabs" role="tablist" aria-label="Room edit mode">
                                    <button
                                      type="button"
                                      role="tab"
                                      aria-selected={assigningRoomMode === "change"}
                                      className={`admin-room-tab ${assigningRoomMode === "change" ? "active" : ""}`}
                                      onClick={() => {
                                        setAssigningRoomMode("change");
                                        setAssigningSwapSource(null);
                                      }}
                                    >
                                      <span>⇄</span>
                                      <span>{t("admin.roomModeChange", "Change")}</span>
                                    </button>
                                    <button
                                      type="button"
                                      role="tab"
                                      aria-selected={assigningRoomMode === "add"}
                                      className={`admin-room-tab ${assigningRoomMode === "add" ? "active" : ""}`}
                                      onClick={() => {
                                        setAssigningRoomMode("add");
                                        setAssigningSwapSource(null);
                                      }}
                                    >
                                      <Plus size={14} />
                                      <span>{t("admin.roomModeAdd", "Add / Remove")}</span>
                                    </button>
                                  </div>
                                  <div style={{ fontSize: "0.76rem", color: assigningSwapSource ? "var(--color-gold)" : "var(--color-text-muted)", fontWeight: assigningSwapSource ? 700 : 500, marginBottom: "8px" }}>
                                    {assigningRoomMode === "change"
                                      ? assigningRoomsDraft.length === 1
                                        ? t("admin.roomSwapHintSingle", "Tap any cabana to replace the current room")
                                        : assigningSwapSource
                                        ? `${t("admin.roomSwapPickingTarget", "Now tap the new cabana to replace Cabana")} ${assigningSwapSource}`
                                        : t("admin.roomSwapHintMulti", "Tap an assigned cabana first, then tap the new cabana to swap")
                                      : t("admin.roomAddHint", "Tap cabanas to add or remove from this booking")}
                                  </div>
                                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))", gap: "6px", marginBottom: "8px" }}>
                                    {ALL_CABANA_IDS.map((roomId) => {
                                      const isSelected = assigningRoomsDraft.includes(roomId);
                                      const isSwapSource = assigningRoomMode === "change" && assigningSwapSource === roomId;
                                      const otherHolder = occupiedByOthers.get(roomId);
                                      return (
                                        <button
                                          key={roomId}
                                          type="button"
                                          onClick={() => {
                                            if (assigningRoomMode === "change") {
                                              if (assigningRoomsDraft.length === 1) {
                                                if (!assigningRoomsDraft.includes(roomId)) {
                                                  setAssigningRoomsDraft([roomId]);
                                                }
                                              } else if (assigningRoomsDraft.includes(roomId)) {
                                                setAssigningSwapSource((prev) => (prev === roomId ? null : roomId));
                                              } else if (assigningSwapSource && assigningRoomsDraft.includes(assigningSwapSource)) {
                                                setAssigningRoomsDraft((prev) =>
                                                  prev.map((id) => (id === assigningSwapSource ? roomId : id)).sort((a, c) => a - c)
                                                );
                                                setAssigningSwapSource(null);
                                              }
                                              return;
                                            }
                                            setAssigningRoomsDraft((prev) =>
                                              prev.includes(roomId)
                                                ? prev.length > 1
                                                  ? prev.filter((id) => id !== roomId)
                                                  : prev
                                                : [...prev, roomId].sort((a, c) => a - c)
                                            );
                                          }}
                                          style={{
                                            padding: "7px 9px",
                                            borderRadius: "8px",
                                            textAlign: "left",
                                            cursor: "pointer",
                                            border: isSwapSource
                                              ? "1.5px solid var(--color-gold)"
                                              : isSelected
                                              ? "1.5px solid #22c55e"
                                              : otherHolder
                                              ? "1px solid rgba(239, 68, 68, 0.45)"
                                              : "1px solid rgba(255,255,255,0.14)",
                                            background: isSwapSource
                                              ? "rgba(226, 185, 112, 0.22)"
                                              : isSelected
                                              ? "rgba(34, 197, 94, 0.2)"
                                              : otherHolder
                                              ? "rgba(239, 68, 68, 0.1)"
                                              : "rgba(0,0,0,0.35)",
                                            color: "#fff",
                                            transition: "all 0.15s ease",
                                          }}
                                        >
                                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 700, fontSize: "0.78rem", color: isSwapSource ? "var(--color-gold)" : isSelected ? "#4ade80" : "#fff" }}>
                                            <span>{t("admin.roomWord", "Cabana")} {roomId}</span>
                                            <span>{isSwapSource ? "⇄" : isSelected ? "✓" : otherHolder ? "⚠️" : t("admin.open", "Open")}</span>
                                          </div>
                                          <div style={{ fontSize: "0.68rem", color: "var(--color-text-muted)", marginTop: "2px" }}>
                                            {CABANA_SHORT_TYPES[roomId]}
                                          </div>
                                          {otherHolder && (
                                            <div style={{ fontSize: "0.65rem", color: "#fca5a5", marginTop: "2px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                              {t("admin.heldByLabel", "Held by:")} {otherHolder}
                                            </div>
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                                    <span style={{ fontSize: "0.74rem", color: "var(--color-text-muted)" }}>
                                      <strong style={{ color: "#4ade80" }}>{assigningRoomsDraft.map((r) => `${t("admin.roomWord", "Cabana")} ${r}`).join(", ")}</strong>
                                    </span>
                                    <div style={{ display: "flex", gap: "6px" }}>
                                      <button
                                        type="button"
                                        onClick={() => setAssigningBookingId(null)}
                                        style={{
                                          background: "rgba(255,255,255,0.06)",
                                          border: "1px solid rgba(255,255,255,0.15)",
                                          color: "#fff",
                                          borderRadius: "6px",
                                          padding: "5px 10px",
                                          fontSize: "0.74rem",
                                          cursor: "pointer",
                                        }}
                                      >
                                        {t("admin.cancelBtn", "Cancel")}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isSavingRoomAssignment}
                                        onClick={() => handleSaveBookingRooms(b, assigningRoomsDraft)}
                                        className="btn-gold"
                                        style={{
                                          padding: "5px 12px",
                                          fontSize: "0.75rem",
                                          fontWeight: 700,
                                          borderRadius: "6px",
                                        }}
                                      >
                                        {isSavingRoomAssignment ? "..." : `${t("admin.confirmBtn", "Confirm")} (${assigningRoomsDraft.map((r) => `${t("admin.roomWord", "Cabana")} ${r}`).join(", ")})`}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>

                          {b.package?.specialRequests && (
                            <div style={{ fontSize: "0.78rem", color: "#cbd5e1", marginTop: "6px", background: "rgba(0,0,0,0.3)", padding: "6px 10px", borderRadius: "8px" }}>
                              📝 {t("admin.noteLabel", "Note:")} {b.package.specialRequests}
                            </div>
                          )}
                        </div>

                        {/* Quick Actions & 3-Way Status Switch */}
                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                          {isFullAdmin && (
                            <div
                              style={{
                                display: "inline-flex",
                                background: "rgba(0,0,0,0.45)",
                                border: "1px solid var(--border-glass)",
                                borderRadius: "10px",
                                padding: "3px",
                                gap: "3px",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => handleBookingStatusChange(b, "pending", false)}
                                title="Mark as Pending (Holds cabana on calendar)"
                                style={{
                                  background: (b.status === "pending" || !b.status)
                                    ? "rgba(226, 185, 112, 0.28)"
                                    : "transparent",
                                  border: (b.status === "pending" || !b.status)
                                    ? "1px solid var(--color-gold)"
                                    : "1px solid transparent",
                                  color: (b.status === "pending" || !b.status) ? "var(--color-gold)" : "var(--color-text-muted)",
                                  fontWeight: (b.status === "pending" || !b.status) ? 700 : 500,
                                  borderRadius: "7px",
                                  padding: "4px 9px",
                                  fontSize: "0.74rem",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  transition: "all 0.15s ease",
                                }}
                              >
                                <Clock size={12} />
                                <span>{t("admin.statusPending", "Pending")}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleBookingStatusChange(b, "confirmed", false)}
                                title="Mark as Confirmed (Holds cabana on calendar & verified)"
                                style={{
                                  background: b.status === "confirmed"
                                    ? "rgba(34, 197, 94, 0.28)"
                                    : "transparent",
                                  border: b.status === "confirmed"
                                    ? "1px solid #22c55e"
                                    : "1px solid transparent",
                                  color: b.status === "confirmed" ? "#4ade80" : "var(--color-text-muted)",
                                  fontWeight: b.status === "confirmed" ? 700 : 500,
                                  borderRadius: "7px",
                                  padding: "4px 9px",
                                  fontSize: "0.74rem",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  transition: "all 0.15s ease",
                                }}
                              >
                                <Check size={12} />
                                <span>{t("admin.statusConfirmed", "Confirmed")}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleBookingStatusChange(b, "cancelled", false)}
                                title="Cancel booking and free its cabanas on calendar"
                                style={{
                                  background: b.status === "cancelled"
                                    ? "rgba(239, 68, 68, 0.25)"
                                    : "transparent",
                                  border: b.status === "cancelled"
                                    ? "1px solid #ef4444"
                                    : "1px solid transparent",
                                  color: b.status === "cancelled" ? "#fca5a5" : "var(--color-text-muted)",
                                  fontWeight: b.status === "cancelled" ? 700 : 500,
                                  borderRadius: "7px",
                                  padding: "4px 9px",
                                  fontSize: "0.74rem",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  transition: "all 0.15s ease",
                                }}
                              >
                                <Ban size={12} />
                                <span>{t("admin.statusCancelled", "Cancelled")}</span>
                              </button>
                            </div>
                          )}

                          {isFullAdmin && (
                            <button
                              type="button"
                              onClick={() => openConfirmationModal(b)}
                              style={{
                                background: "linear-gradient(135deg, rgba(37, 211, 102, 0.2) 0%, rgba(226, 185, 112, 0.2) 100%)",
                                border: "1px solid rgba(37, 211, 102, 0.45)",
                                color: "#4ade80",
                                borderRadius: "8px",
                                padding: "6px 11px",
                                fontSize: "0.78rem",
                                fontWeight: 600,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                              }}
                              title="Review and send payment confirmation note via WhatsApp and Email"
                            >
                              <Send size={13} />
                              <span>{t("admin.confirmationNoteBtn", "Confirmation Note")}</span>
                            </button>
                          )}

                          {isFullAdmin && b.status !== "cancelled" && (
                            <button
                              type="button"
                              onClick={() => openInquiryNoteModal(b)}
                              style={{
                                background: "rgba(226, 185, 112, 0.14)",
                                border: "1px solid rgba(226, 185, 112, 0.5)",
                                color: "var(--color-gold)",
                                borderRadius: "8px",
                                padding: "6px 11px",
                                fontSize: "0.78rem",
                                fontWeight: 600,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                              }}
                              title="Review and send pending/provisional Inquiry Note directly via WhatsApp or Email"
                            >
                              <MessageCircle size={13} />
                              <span>{t("admin.inquiryNoteBtn", "Inquiry Note")}</span>
                            </button>
                          )}

                          {isFullAdmin && (
                            <button
                              type="button"
                              onClick={() => openGuestGuideModal(b, "pre_stay_2_weeks")}
                              style={{
                                background: "linear-gradient(135deg, rgba(226, 185, 112, 0.18) 0%, rgba(56, 189, 248, 0.18) 100%)",
                                border: "1px solid rgba(226, 185, 112, 0.45)",
                                color: "var(--color-gold)",
                                borderRadius: "8px",
                                padding: "6px 11px",
                                fontSize: "0.78rem",
                                fontWeight: 600,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                              }}
                              title="Send 2-Week Pre-Stay Briefing or During-Stay Activity Guide via WhatsApp/Email"
                            >
                              <Compass size={13} />
                              <span>{t("admin.stayGuideBtn", "Stay / Activities Guide")}</span>
                            </button>
                          )}

                          {isFullAdmin && isBookingStayCompleted(b) && (
                            <button
                              type="button"
                              onClick={() => openGoogleReviewModal?.(b)}
                              style={{
                                background: "linear-gradient(135deg, rgba(250, 204, 21, 0.2) 0%, rgba(234, 179, 8, 0.14) 100%)",
                                border: "1px solid rgba(250, 204, 21, 0.55)",
                                color: "#fde047",
                                borderRadius: "8px",
                                padding: "6px 11px",
                                fontSize: "0.78rem",
                                fontWeight: 600,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                              }}
                              title={t("admin.googleReviewBtnTitle", "Send a Google Maps review request via WhatsApp or Email to this guest who completed their stay")}
                            >
                              <Star size={13} fill="#fde047" />
                              <span>{t("admin.googleReviewBtn", "Google Review")}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setVoucherBooking(b)}
                            style={{
                              background: "rgba(255,255,255,0.06)",
                              border: "1px solid var(--border-glass)",
                              color: "#fff",
                              borderRadius: "8px",
                              padding: "6px 11px",
                              fontSize: "0.78rem",
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                            }}
                            title="View & Print Reservation Bill"
                          >
                            <Printer size={14} />
                            <span>{t("admin.voucherBtn", "Bill")}</span>
                          </button>



                          {isFullAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteBookingRecord(b.id)}
                              style={{
                                background: "transparent",
                                border: "1px solid rgba(255,255,255,0.1)",
                                color: "var(--color-text-muted)",
                                borderRadius: "8px",
                                padding: "6px 8px",
                                fontSize: "0.76rem",
                                cursor: "pointer",
                              }}
                              title="Delete record"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pagination */}
              {filteredBookings.length > 0 && (
                <div className="admin-pager">
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span>
                      {t("admin.showing", "Showing")} {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredBookings.length)} {t("admin.ofWord", "of")} {filteredBookings.length}
                    </span>
                    <select id="bookings-page-size" className="admin-input" style={{ padding: "4px 8px" }} value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
                      {[5, 10, 20, 50].map((n) => (
                        <option key={n} value={n}>{n} {t("admin.perPage", "/ page")}</option>
                      ))}
                    </select>
                  </div>
                  {totalPages > 1 && (
                    <div className="admin-pager-pages">
                      <button id="bookings-page-prev" type="button" className="admin-pill-btn" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>{t("admin.prevBtn", "‹ Prev")}</button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter((n) => n === 1 || n === totalPages || Math.abs(n - safePage) <= 1)
                        .map((n, idx, arr) => (
                          <span key={n} style={{ display: "inline-flex", gap: "4px", alignItems: "center" }}>
                            {idx > 0 && n - arr[idx - 1] > 1 && <span>…</span>}
                            <button
                              id={`bookings-page-${n}`}
                              type="button"
                              className={`admin-pill-btn ${n === safePage ? "active" : ""}`}
                              onClick={() => setPage(n)}
                            >
                              {n}
                            </button>
                          </span>
                        ))}
                      <button id="bookings-page-next" type="button" className="admin-pill-btn" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>{t("admin.nextBtn", "Next ›")}</button>
                    </div>
                  )}
                </div>
              )}
            </div>
            )) || null;
}
