"use client";

import { ALL_CABANA_IDS, CABANA_SHORT_TYPES } from "../_lib/cabanas";
import { Bed, CheckCircle2, Lock, X } from "lucide-react";
import { motion } from "framer-motion";
import { useLanguage } from "../../context/LanguageContext";

export default function ConfirmNotificationModal({
  confirmAlertRoomsDraft,
  getStayDatesArray,
  handleConfirmBookingAction,
  isConfirmingBooking,
  parseBookingDetails,
  pendingConfirmNotification,
  setConfirmAlertRoomsDraft,
  setPendingConfirmNotification,
}) {
  const { t } = useLanguage();
  return (pendingConfirmNotification && (() => {
            const parsed = parseBookingDetails(pendingConfirmNotification.message);
            const nights = parsed?.checkIn && parsed?.checkOut ? getStayDatesArray(parsed.checkIn, parsed.checkOut) : [];
            const isFull6 = (parsed?.bookedRooms?.length || 0) >= 6 || parsed?.isWholeResort;

            return (
              <div
                style={{
                  position: "fixed",
                  inset: 0,
                  zIndex: 9999,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "20px",
                  background: "rgba(0, 0, 0, 0.8)",
                  backdropFilter: "blur(6px)",
                }}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  transition={{ duration: 0.2 }}
                  className="glass-panel"
                  style={{
                    maxWidth: "540px",
                    width: "100%",
                    borderRadius: "20px",
                    border: "1px solid var(--border-gold)",
                    background: "linear-gradient(145deg, #0b1c14 0%, #06110c 100%)",
                    boxShadow: "0 25px 60px rgba(0, 0, 0, 0.9)",
                    padding: "24px",
                    position: "relative",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setPendingConfirmNotification(null)}
                    style={{
                      position: "absolute",
                      top: "16px",
                      right: "16px",
                      background: "transparent",
                      border: "none",
                      color: "rgba(255,255,255,0.5)",
                      cursor: "pointer",
                    }}
                  >
                    <X size={20} />
                  </button>

                  <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
                    <div
                      style={{
                        width: "44px",
                        height: "44px",
                        borderRadius: "50%",
                        background: "rgba(226, 185, 112, 0.15)",
                        border: "1px solid var(--border-gold)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "var(--color-gold)",
                        flexShrink: 0,
                      }}
                    >
                      <CheckCircle2 size={24} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: "1.2rem", color: "#fff", margin: 0, fontWeight: 600 }}>
                        {t("admin.confirmBookingAlertTitle", "Confirm Reservation & Lock Cabanas")}
                      </h3>
                      <p style={{ color: "var(--color-text-muted)", fontSize: "0.82rem", margin: "2px 0 0 0" }}>
                        {t("admin.confirmBookingAlertDesc", "Lock the allocated cabanas on the availability calendar and mark this booking confirmed.")}
                      </p>
                    </div>
                  </div>

                  <div
                    style={{
                      background: "rgba(0,0,0,0.5)",
                      borderRadius: "12px",
                      padding: "14px",
                      marginBottom: "16px",
                      border: "1px solid rgba(226, 185, 112, 0.2)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      fontSize: "0.85rem",
                    }}
                  >
                    {parsed?.ref && (
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "var(--color-text-muted)" }}>Ref:</span>
                        <strong style={{ color: "var(--color-gold)" }}>{parsed.ref}</strong>
                      </div>
                    )}
                    {parsed?.guestName && (
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "var(--color-text-muted)" }}>{t("admin.primaryGuest", "Primary Guest:")}</span>
                        <span style={{ color: "#fff", fontWeight: 500 }}>{parsed.guestName}</span>
                      </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--color-text-muted)" }}>{t("admin.checkInDate", "Check-In Date:")}</span>
                      <strong style={{ color: "#fff" }}>
                        {parsed?.checkIn || "N/A"} ➔ {parsed?.checkOut || "N/A"} ({nights.length}N)
                      </strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ color: "var(--color-text-muted)" }}>{t("admin.allocatedCabanas", "Allocated Cabanas:")}</span>
                      <span style={{ color: isFull6 ? "#fca5a5" : "#4ade80", fontWeight: 600 }}>
                        {isFull6 ? t("admin.sixCabanas", "6 Cabanas") : `${t("admin.colCabana", "Cabana")} ${parsed?.bookedRooms?.join(", ")}`}
                      </span>
                    </div>
                  </div>

                  {/* Interactive Cabana Assignment Selector inside Confirm Modal */}
                  <div
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(226, 185, 112, 0.25)",
                      borderRadius: "12px",
                      padding: "12px",
                      marginBottom: "16px",
                    }}
                  >
                    <div style={{ fontSize: "0.78rem", color: "var(--color-gold)", fontWeight: 700, marginBottom: "8px" }}>
                      {t("admin.assignCabanasForGuest", "Assign Specific Cabana(s) for This Guest:")}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px" }}>
                      {ALL_CABANA_IDS.map((roomId) => {
                        const isSelected = confirmAlertRoomsDraft.includes(roomId);
                        return (
                          <button
                            key={roomId}
                            type="button"
                            onClick={() => {
                              setConfirmAlertRoomsDraft((prev) =>
                                prev.includes(roomId)
                                  ? prev.length > 1
                                    ? prev.filter((id) => id !== roomId)
                                    : prev
                                  : [...prev, roomId].sort((a, b) => a - b)
                              );
                            }}
                            style={{
                              padding: "7px 8px",
                              borderRadius: "8px",
                              textAlign: "left",
                              cursor: "pointer",
                              border: isSelected ? "1.5px solid #22c55e" : "1px solid rgba(255,255,255,0.14)",
                              background: isSelected ? "rgba(34, 197, 94, 0.2)" : "rgba(0,0,0,0.4)",
                              color: "#fff",
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "0.76rem", color: isSelected ? "#4ade80" : "#fff" }}>
                              <span>{t("admin.colCabana", "Cabana")} {roomId}</span>
                              <span>{isSelected ? "✓" : ""}</span>
                            </div>
                            <div style={{ fontSize: "0.66rem", color: "var(--color-text-muted)", marginTop: "2px" }}>
                              {CABANA_SHORT_TYPES[roomId]}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <button
                      type="button"
                      disabled={isConfirmingBooking || nights.length === 0}
                      onClick={() => handleConfirmBookingAction(confirmAlertRoomsDraft)}
                      className="btn-gold"
                      style={{
                        padding: "0.85rem",
                        width: "100%",
                        justifyContent: "center",
                        fontSize: "0.9rem",
                        fontWeight: 700,
                      }}
                    >
                      <Bed size={16} />
                      <span>
                        {isConfirmingBooking
                          ? t("admin.confirmingBtn", "Confirming...")
                          : `${t("admin.confirmAndAssignCabanas", "Confirm & Assign Cabana(s)")} ${confirmAlertRoomsDraft.join(", ")}`}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isConfirmingBooking || nights.length === 0}
                      onClick={() => handleConfirmBookingAction(ALL_CABANA_IDS)}
                      style={{
                        background: "rgba(255,255,255,0.06)",
                        border: "1px solid var(--border-glass)",
                        color: "#fff",
                        borderRadius: "10px",
                        padding: "0.75rem",
                        width: "100%",
                        fontSize: "0.84rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                      }}
                    >
                      <Lock size={15} color="var(--color-gold)" />
                      <span>
                        {t("admin.confirmAndLockAll6", "Confirm & Lock All 6 Cabanas (Mark Entire Resort Booked)")}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPendingConfirmNotification(null)}
                      disabled={isConfirmingBooking}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "var(--color-text-muted)",
                        padding: "6px",
                        fontSize: "0.82rem",
                        cursor: "pointer",
                      }}
                    >
                      {t("admin.cancelBtn", "Cancel")}
                    </button>
                  </div>
                </motion.div>
              </div>
            );
          })()) || null;
}
