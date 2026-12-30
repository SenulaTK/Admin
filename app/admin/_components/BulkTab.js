"use client";

import { ALL_CABANA_IDS, CABANA_NAMES } from "../_lib/cabanas";
import { Bed, Calendar, CheckCircle2, Lock, Unlock } from "lucide-react";

export default function BulkTab({
  activeTab,
  adminBlocks,
  blockReason,
  bookedData,
  endDate,
  handleToggleDate,
  handleToggleRange,
  isFullAdmin,
  loading,
  mode,
  selectAllRooms,
  selectedDate,
  selectedRooms,
  setBlockReason,
  setEndDate,
  setMode,
  setSelectedDate,
  setSelectedRooms,
  setStartDate,
  setStatusMsg,
  sortedBookedDates,
  startDate,
  statusMsg,
  t,
  toggleRoomSelection,
}) {
  return (isFullAdmin && activeTab === "bulk" && (
              <>
              <div
                className="glass-panel"
                style={{ padding: "2rem", borderRadius: "20px", border: "1px solid var(--border-gold)" }}
              >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "1.2rem",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <h3
                  style={{
                    fontSize: "1.2rem",
                    color: "var(--color-gold)",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    margin: 0,
                  }}
                >
                  <Calendar size={18} />
                  <span>
                    {mode === "range"
                      ? t("admin.bulkRangeTitle", "Bulk Lock or Free Specific Cabanas for a Date Range")
                      : t("admin.bulkSingleTitle", "Lock or Free Specific Cabanas for a Single Date")}
                  </span>
                </h3>

                <div
                  style={{
                    display: "flex",
                    background: "#0c1d15",
                    border: "1px solid var(--border-glass)",
                    borderRadius: "10px",
                    padding: "3px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMode("range");
                      setStatusMsg("");
                    }}
                    style={{
                      background: mode === "range" ? "var(--color-gold)" : "transparent",
                      color: mode === "range" ? "#040a06" : "var(--color-text-muted)",
                      fontWeight: mode === "range" ? 700 : 500,
                      border: "none",
                      borderRadius: "7px",
                      padding: "6px 14px",
                      fontSize: "0.82rem",
                      cursor: "pointer",
                    }}
                  >
                    {t("admin.dateRangeMode", "Date Range")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("single");
                      setStatusMsg("");
                    }}
                    style={{
                      background: mode === "single" ? "var(--color-gold)" : "transparent",
                      color: mode === "single" ? "#040a06" : "var(--color-text-muted)",
                      fontWeight: mode === "single" ? 700 : 500,
                      border: "none",
                      borderRadius: "7px",
                      padding: "6px 14px",
                      fontSize: "0.82rem",
                      cursor: "pointer",
                    }}
                  >
                    {t("admin.singleDateMode", "Single Date")}
                  </button>
                </div>
              </div>

              {/* Room Target Selection Grid */}
              <div
                style={{
                  background: "rgba(12, 29, 21, 0.6)",
                  border: "1px solid rgba(226, 185, 112, 0.2)",
                  borderRadius: "14px",
                  padding: "1rem 1.2rem",
                  marginBottom: "1.5rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "10px",
                    flexWrap: "wrap",
                    gap: "8px",
                  }}
                >
                  <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "#fff", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Bed size={15} color="var(--color-gold)" />
                    <span>{t("admin.targetCabanas", "Target Cabanas to Modify")} ({selectedRooms.length}/6):</span>
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={selectAllRooms}
                      style={{
                        background: "rgba(226, 185, 112, 0.15)",
                        border: "1px solid var(--border-gold)",
                        color: "var(--color-gold)",
                        borderRadius: "6px",
                        padding: "3px 8px",
                        fontSize: "0.74rem",
                        cursor: "pointer",
                      }}
                    >
                      {t("admin.selectAll6", "Select All 6")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedRooms([1])}
                      style={{
                        background: "rgba(255,255,255,0.05)",
                        border: "1px solid var(--border-glass)",
                        color: "var(--color-text-muted)",
                        borderRadius: "6px",
                        padding: "3px 8px",
                        fontSize: "0.74rem",
                        cursor: "pointer",
                      }}
                    >
                      {t("admin.resetCabana1", "Reset (Cabana 1)")}
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                    gap: "8px",
                  }}
                >
                  {ALL_CABANA_IDS.map((rId) => {
                    const isSelected = selectedRooms.includes(rId);
                    return (
                      <button
                        key={rId}
                        type="button"
                        onClick={() => toggleRoomSelection(rId)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "8px 12px",
                          borderRadius: "8px",
                          border: isSelected
                            ? "1px solid var(--color-gold)"
                            : "1px solid rgba(255,255,255,0.08)",
                          background: isSelected
                            ? "linear-gradient(135deg, rgba(226, 185, 112, 0.25) 0%, rgba(6, 18, 11, 0.8) 100%)"
                            : "rgba(255,255,255,0.03)",
                          color: isSelected ? "#fff" : "var(--color-text-muted)",
                          fontSize: "0.8rem",
                          cursor: "pointer",
                        }}
                      >
                        <span style={{ fontWeight: isSelected ? 600 : 400 }}>{CABANA_NAMES[rId]}</span>
                        {isSelected ? (
                          <CheckCircle2 size={14} color="var(--color-gold)" />
                        ) : (
                          <span style={{ width: 14, height: 14, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.2)" }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {mode === "range" ? (
                <div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px", marginBottom: "1.2rem" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: "6px" }}>
                        {t("admin.startDateLabel", "Start Date (First Night)")}
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        style={{
                          width: "100%",
                          background: "#0c1d15",
                          border: "1px solid var(--border-glass)",
                          borderRadius: "10px",
                          padding: "0.75rem 1rem",
                          color: "#fff",
                          fontSize: "0.95rem",
                          colorScheme: "dark",
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: "6px" }}>
                        {t("admin.endDateLabel", "End Date (Inclusive)")}
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        style={{
                          width: "100%",
                          background: "#0c1d15",
                          border: "1px solid var(--border-glass)",
                          borderRadius: "10px",
                          padding: "0.75rem 1rem",
                          color: "#fff",
                          fontSize: "0.95rem",
                          colorScheme: "dark",
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: "6px" }}>
                        {t("admin.blockReasonLabel", "Block Note / Reason (Optional)")}
                      </label>
                      <input
                        type="text"
                        value={blockReason}
                        onChange={(e) => setBlockReason(e.target.value)}
                        placeholder="e.g. Maintenance / Private Event"
                        style={{
                          width: "100%",
                          background: "#0c1d15",
                          border: "1px solid var(--border-glass)",
                          borderRadius: "10px",
                          padding: "0.75rem 1rem",
                          color: "#fff",
                          fontSize: "0.9rem",
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      disabled={!startDate || !endDate || loading}
                      onClick={() => handleToggleRange("block")}
                      className="btn-gold"
                      style={{
                        padding: "0.75rem 1.4rem",
                        opacity: !startDate || !endDate || loading ? 0.6 : 1,
                        cursor: !startDate || !endDate || loading ? "not-allowed" : "pointer",
                      }}
                    >
                      <Lock size={16} />
                      <span>
                        {selectedRooms.length === 6
                          ? t("admin.markRangeFull", "Mark Range as Fully Booked (All 6 Cabanas)")
                          : `${t("admin.roomWord", "Cabana")} (${selectedRooms.join(", ")})`}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={!startDate || !endDate || loading}
                      onClick={() => handleToggleRange("unblock")}
                      style={{
                        background: "transparent",
                        border: "1px solid var(--border-glass)",
                        color: "var(--color-text-muted)",
                        borderRadius: "9999px",
                        padding: "0.75rem 1.4rem",
                        fontSize: "0.9rem",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        cursor: !startDate || !endDate || loading ? "not-allowed" : "pointer",
                        opacity: !startDate || !endDate || loading ? 0.5 : 1,
                      }}
                    >
                      <Unlock size={16} />
                      <span>{t("admin.freeRangeBtn", "Free / Re-open Selected Cabanas")}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "flex-end" }}>
                    <div style={{ flex: "1 1 240px" }}>
                      <label style={{ display: "block", fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: "6px" }}>
                        {t("admin.selectDateLabel", "Select Date (YYYY-MM-DD)")}
                      </label>
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        style={{
                          width: "100%",
                          background: "#0c1d15",
                          border: "1px solid var(--border-glass)",
                          borderRadius: "10px",
                          padding: "0.75rem 1rem",
                          color: "#fff",
                          fontSize: "0.95rem",
                          colorScheme: "dark",
                        }}
                      />
                    </div>
                    {selectedDate && (() => {
                      const bookedRooms = bookedData[selectedDate] || [];
                      const isFull = bookedRooms.length >= 6;
                      const freeCount = Math.max(0, 6 - bookedRooms.length);
                      return (
                        <div
                          style={{
                            flex: "1 1 100%",
                            background: isFull ? "rgba(239, 68, 68, 0.12)" : "rgba(226, 185, 112, 0.08)",
                            border: `1px solid ${isFull ? "rgba(239, 68, 68, 0.35)" : "var(--border-glass)"}`,
                            borderRadius: "10px",
                            padding: "8px 12px",
                            fontSize: "0.82rem",
                            color: isFull ? "#fca5a5" : "var(--color-text-muted)",
                          }}
                        >
                          {isFull ? (
                            <span>🔒 <strong>{selectedDate} — {t("admin.fullyBookedAll6", "Fully Booked (All 6 Cabanas)")}</strong></span>
                          ) : bookedRooms.length > 0 ? (
                            <span>ℹ️ <strong>{selectedDate}</strong>: <strong>{bookedRooms.length} {t("admin.bookedWord", "Booked")}</strong> ({bookedRooms.join(", ")}) • <strong>{freeCount} {t("admin.freeWord", "Free")}</strong></span>
                          ) : (
                            <span>✨ <strong>{selectedDate}</strong>: 6 {t("admin.freeWord", "Free")}</span>
                          )}
                        </div>
                      );
                    })()}

                    <button
                      type="button"
                      disabled={!selectedDate || loading}
                      onClick={() => handleToggleDate(selectedDate, "block")}
                      className="btn-gold"
                      style={{
                        padding: "0.75rem 1.4rem",
                        opacity: !selectedDate || loading ? 0.6 : 1,
                        cursor: !selectedDate || loading ? "not-allowed" : "pointer",
                      }}
                    >
                      <Lock size={16} />
                      <span>
                        {selectedRooms.length === 6
                          ? t("admin.markSingleFull", "Mark as Fully Booked (All 6 Cabanas)")
                          : `${t("admin.roomWord", "Cabana")} (${selectedRooms.join(", ")})`}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={!selectedDate || loading}
                      onClick={() => handleToggleDate(selectedDate, "unblock")}
                      style={{
                        background: "transparent",
                        border: "1px solid var(--border-glass)",
                        color: "var(--color-text-muted)",
                        borderRadius: "9999px",
                        padding: "0.75rem 1.4rem",
                        fontSize: "0.9rem",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        cursor: !selectedDate || loading ? "not-allowed" : "pointer",
                        opacity: !selectedDate || loading ? 0.5 : 1,
                      }}
                    >
                      <Unlock size={16} />
                      <span>{t("admin.freeSelectedBtn", "Free Selected Cabanas")}</span>
                    </button>
                  </div>
                </div>
              )}

              {statusMsg && (
                <div
                  style={{
                    marginTop: "1rem",
                    fontSize: "0.88rem",
                    color: statusMsg.startsWith("✓") ? "#4ade80" : "#f87171",
                  }}
                >
                  {statusMsg}
                </div>
              )}
            </div>

            {/* SECTION 4: Active Date-by-Date Room Allocations */}
            <div className="glass-panel" style={{ padding: "2rem", borderRadius: "20px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "1.2rem",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <div>
                  <h3 style={{ fontSize: "1.2rem", color: "#fff", margin: 0 }}>
                    {t("admin.allocationsTitle", "Date-by-Date Cabana Allocations")} ({sortedBookedDates.length})
                  </h3>
                  <p style={{ color: "var(--color-text-muted)", fontSize: "0.8rem", margin: "4px 0 0 0" }}>
                    {t("admin.allocationsSub", "Dates with 6 cabanas booked show as Fully Booked (locked on public website).")}
                  </p>
                </div>
              </div>

              {sortedBookedDates.length === 0 ? (
                <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
                  {t("admin.noActiveDateAllocations", "No dates currently have active cabana reservations.")}
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {sortedBookedDates.map((dateStr) => {
                    const rooms = bookedData[dateStr] || [];
                    const isFullyBooked = rooms.length >= 6;
                    const availableCount = 6 - rooms.length;
                    const blockNote = adminBlocks[dateStr]?.reason;

                    return (
                      <div
                        key={dateStr}
                        style={{
                          background: isFullyBooked ? "rgba(239, 68, 68, 0.1)" : "rgba(226, 185, 112, 0.08)",
                          border: isFullyBooked
                            ? "1px solid rgba(239, 68, 68, 0.35)"
                            : "1px solid rgba(226, 185, 112, 0.25)",
                          borderRadius: "14px",
                          padding: "14px 18px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "12px",
                        }}
                      >
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                            <strong style={{ color: isFullyBooked ? "#fca5a5" : "var(--color-gold)", fontSize: "1.05rem" }}>
                              {dateStr}
                            </strong>
                            <span
                              style={{
                                fontSize: "0.74rem",
                                fontWeight: 700,
                                textTransform: "uppercase",
                                padding: "2px 8px",
                                borderRadius: "9999px",
                                background: isFullyBooked ? "#ef4444" : "rgba(34, 197, 94, 0.2)",
                                color: isFullyBooked ? "#fff" : "#4ade80",
                              }}
                            >
                              {isFullyBooked ? t("admin.fullyBookedAll6", "Fully Booked (All 6 Cabanas)") : `${rooms.length} ${t("admin.bookedWord", "Booked")} • ${availableCount} ${t("admin.leftWord", "Left")}`}
                            </span>
                            {blockNote && (
                              <span style={{ fontSize: "0.76rem", color: "#cbd5e1", background: "rgba(0,0,0,0.35)", padding: "2px 8px", borderRadius: "6px" }}>
                                📌 {blockNote}
                              </span>
                            )}
                          </div>

                          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "8px" }}>
                            {ALL_CABANA_IDS.map((rId) => {
                              const isBooked = rooms.includes(rId);
                              return (
                                <span
                                  key={rId}
                                  style={{
                                    fontSize: "0.72rem",
                                    padding: "2px 7px",
                                    borderRadius: "6px",
                                    background: isBooked ? "rgba(239, 68, 68, 0.25)" : "rgba(255, 255, 255, 0.05)",
                                    border: isBooked ? "1px solid rgba(239, 68, 68, 0.4)" : "1px solid rgba(255, 255, 255, 0.1)",
                                    color: isBooked ? "#fca5a5" : "var(--color-text-muted)",
                                  }}
                                >
                                  {CABANA_NAMES[rId]}: {isBooked ? t("admin.bookedWord", "Booked") : t("admin.freeWord", "Free")}
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        {isFullAdmin && (
                          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                            {!isFullyBooked && (
                              <button
                                type="button"
                                onClick={() => handleToggleDate(dateStr, "block", ALL_CABANA_IDS)}
                                style={{
                                  background: "rgba(239, 68, 68, 0.15)",
                                  border: "1px solid rgba(239, 68, 68, 0.3)",
                                  color: "#fca5a5",
                                  borderRadius: "8px",
                                  padding: "6px 12px",
                                  fontSize: "0.78rem",
                                  cursor: "pointer",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "4px",
                                }}
                              >
                                <Lock size={13} />
                                <span>{t("admin.lockAll6", "Lock All 6")}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleToggleDate(dateStr, "unblock", ALL_CABANA_IDS)}
                              style={{
                                background: "rgba(255, 255, 255, 0.08)",
                                border: "1px solid var(--border-glass)",
                                borderRadius: "8px",
                                color: "#fff",
                                padding: "6px 12px",
                                fontSize: "0.78rem",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "4px",
                              }}
                            >
                              <Unlock size={13} />
                              <span>{t("admin.freeAllRooms", "Free All Rooms")}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            </>
            )) || null;
}
