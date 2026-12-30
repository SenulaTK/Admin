"use client";

import { ALL_CABANA_IDS, CABANA_SHORT_TYPES } from "../_lib/cabanas";
import { AlertCircle, Bed, Calendar, Check, CheckCircle2, Copy, CreditCard, Flame, Mail, MessageCircle, Send, X } from "lucide-react";
import { motion } from "framer-motion";

export default function ConfirmationNoteModal({
  buildConfirmationNoteText,
  buildGoogleCalendarUrl,
  confirmationAdvanceAmount,
  confirmationAmount,
  confirmationBbqPrice,
  confirmationEmail,
  confirmationFeedback,
  confirmationIncludeBbq,
  confirmationIsSending,
  confirmationModalBooking,
  confirmationNoteText,
  confirmationPaymentStatus,
  confirmationPhone,
  confirmationRooms,
  confirmationShowAdvanceBalance,
  copiedNote,
  getOccupiedRoomsByOtherBookings,
  handleConfirmAndSendNote,
  setConfirmationAdvanceAmount,
  setConfirmationAmount,
  setConfirmationEmail,
  setConfirmationFeedback,
  setConfirmationIncludeBbq,
  setConfirmationModalBooking,
  setConfirmationNoteText,
  setConfirmationPaymentStatus,
  setConfirmationPhone,
  setConfirmationRooms,
  setConfirmationShowAdvanceBalance,
  setCopiedNote,
  t,
}) {
  return (confirmationModalBooking && (
            <div
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "20px",
                background: "rgba(0, 0, 0, 0.85)",
                backdropFilter: "blur(8px)",
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                transition={{ duration: 0.2 }}
                className="glass-panel"
                style={{
                  maxWidth: "680px",
                  width: "100%",
                  maxHeight: "92vh",
                  overflowY: "auto",
                  borderRadius: "20px",
                  border: "1px solid var(--border-gold)",
                  background: "linear-gradient(145deg, #0b1c14 0%, #06110c 100%)",
                  boxShadow: "0 25px 60px rgba(0, 0, 0, 0.9)",
                  padding: "26px",
                  position: "relative",
                }}
              >
                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => {
                    setConfirmationModalBooking(null);
                    setConfirmationFeedback(null);
                  }}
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

                {/* Header */}
                <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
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
                    <Send size={22} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: "1.22rem", color: "#fff", margin: 0, fontWeight: 600 }}>
                      {t("admin.confirmationModalTitleFull", "Send Payment & Reservation Confirmation Note")}
                    </h3>
                    <p style={{ color: "var(--color-text-muted)", fontSize: "0.82rem", margin: "3px 0 0 0" }}>
                      {t("admin.confirmationModalSub", "Dispatch verified confirmation note to guest via WhatsApp and Email upon payment receipt.")}
                    </p>
                  </div>
                </div>

                {/* Booking Key Info Strip */}
                <div
                  style={{
                    background: "rgba(0,0,0,0.45)",
                    borderRadius: "12px",
                    padding: "12px 16px",
                    marginBottom: "18px",
                    border: "1px solid rgba(226, 185, 112, 0.2)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                    fontSize: "0.84rem",
                  }}
                >
                  <div>
                    <span style={{ color: "var(--color-text-muted)" }}>{t("admin.refLabel", "Ref:")} </span>
                    <strong style={{ color: "var(--color-gold)" }}>{confirmationModalBooking.id}</strong>
                    <span style={{ color: "rgba(255,255,255,0.4)", margin: "0 8px" }}>•</span>
                    <strong style={{ color: "#fff" }}>{confirmationModalBooking.guest?.fullName || t("admin.colGuest", "Guest")}</strong>
                  </div>
                  <div>
                    <span style={{ color: "var(--color-text-muted)" }}>{t("admin.stayLabel", "Stay:")} </span>
                    <span style={{ color: "#fff" }}>
                      {confirmationModalBooking.stay?.checkIn} &rarr; {confirmationModalBooking.stay?.checkOut} ({t("admin.assignedLabel", "Assigned:")} {confirmationRooms.map((r) => `${t("admin.colCabana", "Cabana")} ${r}`).join(", ")})
                    </span>
                  </div>
                </div>

                {/* Owner Cabana Assignment Picker inside Confirmation Note Modal */}
                {(() => {
                  const occupiedByOthers = getOccupiedRoomsByOtherBookings(confirmationModalBooking);
                  return (
                    <div
                      style={{
                        background: "rgba(255,255,255,0.03)",
                        border: "1px solid rgba(226, 185, 112, 0.28)",
                        borderRadius: "12px",
                        padding: "12px 14px",
                        marginBottom: "16px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px", marginBottom: "8px" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.82rem", color: "var(--color-gold)", fontWeight: 700 }}>
                          <Bed size={15} />
                          <span>{t("admin.assignPhysicalCabanas", "Assign Physical Cabana(s) for This Guest (1–6):")}</span>
                        </label>
                        <span style={{ fontSize: "0.75rem", color: "#4ade80", fontWeight: 600 }}>
                          {t("admin.activeLabel", "Active:")} {confirmationRooms.map((r) => `${t("admin.colCabana", "Cabana")} ${r}`).join(", ")}
                        </span>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))", gap: "6px" }}>
                        {ALL_CABANA_IDS.map((roomId) => {
                          const isSelected = confirmationRooms.includes(roomId);
                          const otherHolder = occupiedByOthers.get(roomId);
                          return (
                            <button
                              key={roomId}
                              type="button"
                              onClick={() => {
                                const nextRooms = confirmationRooms.includes(roomId)
                                  ? confirmationRooms.length > 1
                                    ? confirmationRooms.filter((id) => id !== roomId)
                                    : confirmationRooms
                                  : [...confirmationRooms, roomId].sort((a, b) => a - b);
                                setConfirmationRooms(nextRooms);
                                setConfirmationNoteText(
                                  buildConfirmationNoteText(confirmationModalBooking, {
                                    paymentStatus: confirmationPaymentStatus,
                                    amount: confirmationAmount,
                                    showAdvanceBalance: confirmationShowAdvanceBalance,
                                    advanceAmount: confirmationAdvanceAmount,
                                    includeBbq: confirmationIncludeBbq,
                                    bbqPrice: confirmationBbqPrice,
                                    allocatedRooms: nextRooms,
                                  })
                                );
                              }}
                              style={{
                                padding: "7px 9px",
                                borderRadius: "8px",
                                textAlign: "left",
                                cursor: "pointer",
                                border: isSelected
                                  ? "1.5px solid #22c55e"
                                  : otherHolder
                                  ? "1px solid rgba(239, 68, 68, 0.45)"
                                  : "1px solid rgba(255,255,255,0.14)",
                                background: isSelected
                                  ? "rgba(34, 197, 94, 0.2)"
                                  : otherHolder
                                  ? "rgba(239, 68, 68, 0.1)"
                                  : "rgba(0,0,0,0.4)",
                                color: "#fff",
                                transition: "all 0.15s ease",
                              }}
                            >
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 700, fontSize: "0.78rem", color: isSelected ? "#4ade80" : "#fff" }}>
                                <span>{t("admin.colCabana", "Cabana")} {roomId}</span>
                                <span>{isSelected ? `✓ ${t("admin.assignedBadge", "Assigned")}` : otherHolder ? `⚠️ ${t("admin.takenBadge", "Taken")}` : t("admin.openBadge", "Open")}</span>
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
                    </div>
                  );
                })()}

                {/* Two-Column Form for Recipient & Payment Details */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "14px", marginBottom: "16px" }}>
                  <div>
                    <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.82rem", color: "#4ade80", fontWeight: 600, marginBottom: "6px" }}>
                      <MessageCircle size={14} />
                      <span>{t("admin.whatsappPhoneShort", "WhatsApp Phone Number")}</span>
                    </label>
                    <input
                      type="text"
                      value={confirmationPhone}
                      onChange={(e) => setConfirmationPhone(e.target.value)}
                      placeholder="e.g. +1 555 010 0000"
                      className="admin-input"
                      style={{ width: "100%", padding: "9px 12px", fontSize: "0.88rem", borderRadius: "8px" }}
                    />
                    <span style={{ fontSize: "0.74rem", color: "var(--color-text-muted)", marginTop: "4px", display: "block" }}>
                      {t("admin.whatsappLaunchHint", "Will launch WhatsApp message directly to this number.")}
                    </span>
                  </div>

                  <div>
                    <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.82rem", color: "#7dd3fc", fontWeight: 600, marginBottom: "6px" }}>
                      <Mail size={14} />
                      <span>{t("admin.guestEmailOptional", "Guest Email (Optional)")}</span>
                    </label>
                    <input
                      type="email"
                      value={confirmationEmail}
                      onChange={(e) => setConfirmationEmail(e.target.value)}
                      placeholder="e.g. guest@example.com"
                      className="admin-input"
                      style={{ width: "100%", padding: "9px 12px", fontSize: "0.88rem", borderRadius: "8px" }}
                    />
                    <span style={{ fontSize: "0.74rem", color: "var(--color-text-muted)", marginTop: "4px", display: "block" }}>
                      {confirmationEmail ? t("admin.brandedEmailHint", "Branded HTML confirmation email will be delivered.") : t("admin.emailOptionalHint", "Optional: leave blank if guest has no email.")}
                    </span>
                  </div>

                  <div>
                    <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.82rem", color: "var(--color-gold)", fontWeight: 600, marginBottom: "6px" }}>
                      <CreditCard size={14} />
                      <span>{t("admin.paymentStatusLabel", "Payment Status")}</span>
                    </label>
                    <select
                      value={confirmationPaymentStatus}
                      onChange={(e) => {
                        const newStatus = e.target.value;
                        const isAdv = newStatus.toLowerCase().includes("advance");
                        const nextShowAdv = isAdv ? true : newStatus === "Full Payment Received" ? false : confirmationShowAdvanceBalance;
                        const nextAdvAmt =
                          newStatus === "Advance Deposit Received (50%)"
                            ? String(Math.round((Number(confirmationAmount) || 0) * 0.5))
                            : confirmationAdvanceAmount;
                        setConfirmationPaymentStatus(newStatus);
                        setConfirmationShowAdvanceBalance(nextShowAdv);
                        if (newStatus === "Advance Deposit Received (50%)") {
                          setConfirmationAdvanceAmount(nextAdvAmt);
                        }
                        setConfirmationNoteText(
                          buildConfirmationNoteText(confirmationModalBooking, {
                            paymentStatus: newStatus,
                            amount: confirmationAmount,
                            showAdvanceBalance: nextShowAdv,
                            advanceAmount: nextAdvAmt,
                            includeBbq: confirmationIncludeBbq,
                            bbqPrice: confirmationBbqPrice,
                            allocatedRooms: confirmationRooms,
                          })
                        );
                      }}
                      className="admin-input"
                      style={{ width: "100%", padding: "9px 12px", fontSize: "0.88rem", borderRadius: "8px", background: "#06110c", color: "#fff" }}
                    >
                      <option value="Full Payment Received">{t("admin.optFullPayment", "Full Payment Received (100% Paid)")}</option>
                      <option value="Advance Deposit Received (50%)">{t("admin.optAdvance50", "Advance Deposit Received (50%)")}</option>
                      <option value="Advance Deposit Received">{t("admin.optAdvanceCustom", "Advance Deposit Received (Custom)")}</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "0.82rem", color: "var(--color-gold)", fontWeight: 600, marginBottom: "6px" }}>
                      {confirmationShowAdvanceBalance ? t("admin.totalResAmountLkr", "Total Reservation Amount (LKR)") : t("admin.amountReceivedLkr", "Amount Received / Verified (LKR)")}
                    </label>
                    <input
                      type="number"
                      value={confirmationAmount}
                      onChange={(e) => {
                        const val = e.target.value;
                        setConfirmationAmount(val);
                        setConfirmationNoteText(
                          buildConfirmationNoteText(confirmationModalBooking, {
                            paymentStatus: confirmationPaymentStatus,
                            amount: val,
                            showAdvanceBalance: confirmationShowAdvanceBalance,
                            advanceAmount: confirmationAdvanceAmount,
                            includeBbq: confirmationIncludeBbq,
                            bbqPrice: confirmationBbqPrice,
                            allocatedRooms: confirmationRooms,
                          })
                        );
                      }}
                      placeholder={t("admin.amountInLkrPlaceholder", "Amount in LKR")}
                      className="admin-input"
                      style={{ width: "100%", padding: "9px 12px", fontSize: "0.88rem", borderRadius: "8px" }}
                    />
                  </div>
                </div>

                {/* Advance & Balance Payment Breakdown Toggle Card */}
                <div
                  style={{
                    background: confirmationShowAdvanceBalance ? "rgba(34, 197, 94, 0.08)" : "rgba(255, 255, 255, 0.02)",
                    border: confirmationShowAdvanceBalance ? "1.5px solid rgba(34, 197, 94, 0.55)" : "1px solid var(--border-glass)",
                    borderRadius: "12px",
                    padding: "12px 16px",
                    marginBottom: "14px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "12px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <div
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "8px",
                          background: confirmationShowAdvanceBalance ? "#16a34a" : "rgba(255,255,255,0.06)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#fff",
                        }}
                      >
                        <CreditCard size={18} />
                      </div>
                      <div>
                        <div style={{ color: confirmationShowAdvanceBalance ? "#4ade80" : "#fff", fontWeight: 700, fontSize: "0.88rem" }}>
                          {t("admin.displayAdvanceBalance", "Display Advance & Balance Payment")}
                        </div>
                        <div style={{ fontSize: "0.76rem", color: "var(--color-text-muted)", marginTop: "2px" }}>
                          {t("admin.displayAdvanceBalanceSub", "Include advance paid and remaining balance due (Cash / Card / Bank Transfer) in the confirmation note.")}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const nextShow = !confirmationShowAdvanceBalance;
                        const totalVal = Math.max(0, Number(confirmationAmount || 0));
                        const nextAdv =
                          nextShow && (!confirmationAdvanceAmount || Number(confirmationAdvanceAmount) <= 0)
                            ? String(Math.round(totalVal * 0.5))
                            : confirmationAdvanceAmount;
                        setConfirmationShowAdvanceBalance(nextShow);
                        if (nextShow && nextAdv !== confirmationAdvanceAmount) {
                          setConfirmationAdvanceAmount(nextAdv);
                        }
                        setConfirmationNoteText(
                          buildConfirmationNoteText(confirmationModalBooking, {
                            paymentStatus: confirmationPaymentStatus,
                            amount: confirmationAmount,
                            showAdvanceBalance: nextShow,
                            advanceAmount: nextAdv,
                            includeBbq: confirmationIncludeBbq,
                            bbqPrice: confirmationBbqPrice,
                            allocatedRooms: confirmationRooms,
                          })
                        );
                      }}
                      style={{
                        padding: "6px 14px",
                        borderRadius: "8px",
                        border: confirmationShowAdvanceBalance ? "1.5px solid #22c55e" : "1px solid var(--border-glass)",
                        background: confirmationShowAdvanceBalance ? "#16a34a" : "rgba(255, 255, 255, 0.05)",
                        color: "#fff",
                        cursor: "pointer",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      {confirmationShowAdvanceBalance ? t("admin.advanceBalanceShown", "Advance & Balance Shown ✓") : t("admin.showAdvanceBalance", "+ Show Advance & Balance")}
                    </button>
                  </div>

                  {confirmationShowAdvanceBalance && (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                        gap: "12px",
                        marginTop: "12px",
                        paddingTop: "12px",
                        borderTop: "1px solid rgba(255,255,255,0.08)",
                      }}
                    >
                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", color: "#4ade80", fontWeight: 600, marginBottom: "5px" }}>
                          {t("admin.advancePaymentReceivedLkr", "Advance Payment Received (LKR)")}
                        </label>
                        <input
                          type="number"
                          value={confirmationAdvanceAmount}
                          onChange={(e) => {
                            const advVal = e.target.value;
                            setConfirmationAdvanceAmount(advVal);
                            setConfirmationNoteText(
                              buildConfirmationNoteText(confirmationModalBooking, {
                                paymentStatus: confirmationPaymentStatus,
                                amount: confirmationAmount,
                                showAdvanceBalance: true,
                                advanceAmount: advVal,
                                includeBbq: confirmationIncludeBbq,
                                bbqPrice: confirmationBbqPrice,
                                allocatedRooms: confirmationRooms,
                              })
                            );
                          }}
                          placeholder={t("admin.advanceAmountPlaceholder", "Advance amount in LKR")}
                          className="admin-input"
                          style={{ width: "100%", padding: "8px 12px", fontSize: "0.86rem", borderRadius: "8px" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-gold)", fontWeight: 600, marginBottom: "5px" }}>
                          {t("admin.balanceDueAuto", "Balance Amount Due (Auto-Calculated)")}
                        </label>
                        <div
                          style={{
                            padding: "8px 12px",
                            borderRadius: "8px",
                            background: "rgba(0,0,0,0.45)",
                            border: "1px solid rgba(226, 185, 112, 0.3)",
                            color: "#fff",
                            fontWeight: 700,
                            fontSize: "0.9rem",
                          }}
                        >
                          Rs. {Math.max(0, Number(confirmationAmount || 0) - Number(confirmationAdvanceAmount || 0)).toLocaleString()} LKR
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* BBQ Culinary Option Toggle Card */}
                <div
                  style={{
                    background: confirmationIncludeBbq ? "rgba(234, 88, 12, 0.12)" : "rgba(255, 255, 255, 0.02)",
                    border: confirmationIncludeBbq ? "1.5px solid #ea580c" : "1px solid var(--border-glass)",
                    borderRadius: "12px",
                    padding: "12px 16px",
                    marginBottom: "18px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "12px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div
                      style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "8px",
                        background: confirmationIncludeBbq ? "#ea580c" : "rgba(255,255,255,0.06)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#fff",
                      }}
                    >
                      <Flame size={18} />
                    </div>
                    <div>
                      <div style={{ color: confirmationIncludeBbq ? "#fb923c" : "#fff", fontWeight: 700, fontSize: "0.88rem" }}>
                        {t("admin.bbqNightTitle", "Riverside Starlit Charcoal BBQ Night")}
                      </div>
                      <div style={{ fontSize: "0.76rem", color: "var(--color-text-muted)", marginTop: "2px" }}>
                        {t("admin.bbqNightAddHint", "Add BBQ pricing to the booking confirmation note")} (+Rs. 4,000/adult • ~Rs. {confirmationBbqPrice.toLocaleString()} LKR).
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={() => {
                        const newIncludeBbq = !confirmationIncludeBbq;
                        setConfirmationIncludeBbq(newIncludeBbq);
                        
                        // Calculate updated amount
                        const currentAmt = Number(confirmationAmount) || 0;
                        const newAmt = newIncludeBbq
                          ? currentAmt + confirmationBbqPrice
                          : Math.max(0, currentAmt - confirmationBbqPrice);
                        
                        setConfirmationAmount(String(newAmt));
                        setConfirmationNoteText(
                          buildConfirmationNoteText(confirmationModalBooking, {
                            paymentStatus: confirmationPaymentStatus,
                            amount: newAmt,
                            showAdvanceBalance: confirmationShowAdvanceBalance,
                            advanceAmount: confirmationAdvanceAmount,
                            includeBbq: newIncludeBbq,
                            bbqPrice: confirmationBbqPrice,
                            allocatedRooms: confirmationRooms,
                          })
                        );
                      }}
                      style={{
                        padding: "6px 14px",
                        borderRadius: "8px",
                        border: confirmationIncludeBbq ? "1.5px solid #ea580c" : "1px solid var(--border-glass)",
                        background: confirmationIncludeBbq ? "#ea580c" : "rgba(255, 255, 255, 0.05)",
                        color: "#fff",
                        cursor: "pointer",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <Flame size={14} />
                      {confirmationIncludeBbq ? t("admin.bbqIncludedBtn", "BBQ Included ✓") : t("admin.addBbqOptionBtn", "+ Add BBQ Option")}
                    </button>
                  </div>
                </div>

                {/* Confirmation Note Editor & Preview */}
                <div style={{ marginBottom: "18px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                    <label style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", fontWeight: 600 }}>
                      {t("admin.confirmationNoteContentLabel", "Confirmation Note Content (Editable):")}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmationNoteText(
                          buildConfirmationNoteText(confirmationModalBooking, {
                            paymentStatus: confirmationPaymentStatus,
                            amount: confirmationAmount,
                            showAdvanceBalance: confirmationShowAdvanceBalance,
                            advanceAmount: confirmationAdvanceAmount,
                            includeBbq: confirmationIncludeBbq,
                            bbqPrice: confirmationBbqPrice,
                            allocatedRooms: confirmationRooms,
                          })
                        );
                      }}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "var(--color-gold)",
                        fontSize: "0.76rem",
                        cursor: "pointer",
                        textDecoration: "underline",
                      }}
                    >
                      {t("admin.resetStandardNote", "Reset to Standard Note")}
                    </button>
                  </div>
                  <textarea
                    rows={9}
                    value={confirmationNoteText}
                    onChange={(e) => setConfirmationNoteText(e.target.value)}
                    className="admin-input"
                    style={{
                      width: "100%",
                      padding: "12px 14px",
                      fontSize: "0.84rem",
                      lineHeight: 1.55,
                      fontFamily: "monospace",
                      borderRadius: "10px",
                      background: "rgba(0,0,0,0.6)",
                      color: "#e5e7eb",
                      border: "1px solid rgba(226, 185, 112, 0.3)",
                      resize: "vertical",
                    }}
                  />
                </div>

                {/* POST-DISPATCH FEEDBACK (if sent) */}
                {confirmationFeedback && (
                  <div
                    style={{
                      background: "rgba(34, 197, 94, 0.15)",
                      border: "1px solid rgba(34, 197, 94, 0.45)",
                      borderRadius: "12px",
                      padding: "14px 16px",
                      marginBottom: "16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#4ade80", fontWeight: 600, fontSize: "0.92rem" }}>
                      <CheckCircle2 size={18} />
                      <span>{confirmationFeedback.message}</span>
                    </div>

                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                      {confirmationFeedback.waUrl && (
                        <a
                          href={confirmationFeedback.waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            background: "#25D366",
                            color: "#000",
                            borderRadius: "8px",
                            padding: "6px 14px",
                            fontSize: "0.8rem",
                            fontWeight: 700,
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          <MessageCircle size={14} />
                          <span>{t("admin.openWaChat", "Open WhatsApp Chat")}</span>
                        </a>
                      )}

                      {confirmationFeedback.mailtoUrl && (
                        <a
                          href={confirmationFeedback.mailtoUrl}
                          style={{
                            background: "rgba(56, 189, 248, 0.2)",
                            border: "1px solid rgba(56, 189, 248, 0.5)",
                            color: "#7dd3fc",
                            borderRadius: "8px",
                            padding: "6px 14px",
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          <Mail size={14} />
                          <span>{t("admin.openEmailApp", "Open in Email App")}</span>
                        </a>
                      )}

                      {(() => {
                        const gCalUrl = buildGoogleCalendarUrl(confirmationModalBooking);
                        const isInternalCal = gCalUrl?.startsWith("/admin/calendar");
                        return gCalUrl ? (
                          <a
                            href={gCalUrl}
                            target={isInternalCal ? undefined : "_blank"}
                            rel={isInternalCal ? undefined : "noopener noreferrer"}
                            style={{
                              background: "rgba(66, 133, 244, 0.18)",
                              border: "1px solid rgba(66, 133, 244, 0.5)",
                              color: "#93c5fd",
                              borderRadius: "8px",
                              padding: "6px 14px",
                              fontSize: "0.8rem",
                              fontWeight: 700,
                              textDecoration: "none",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                            title={t("admin.saveToGoogleCalendar", "Save to Google Calendar")}
                          >
                            <Calendar size={14} />
                            <span>{t("admin.saveToGoogleCalendar", "Save to Google Calendar")}</span>
                          </a>
                        ) : null;
                      })()}
                    </div>
                  </div>
                )}

                {/* VERIFICATION & CONFIRMATION QUESTION BOX */}
                <div
                  style={{
                    background: "linear-gradient(135deg, rgba(234, 179, 8, 0.1) 0%, rgba(34, 197, 94, 0.1) 100%)",
                    border: "1.5px solid rgba(234, 179, 8, 0.4)",
                    borderRadius: "14px",
                    padding: "16px 18px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
                    <AlertCircle size={20} color="#facc15" style={{ flexShrink: 0, marginTop: "2px" }} />
                    <div>
                      <div style={{ color: "#fef08a", fontWeight: 700, fontSize: "0.96rem" }}>
                        {t("admin.isConfirmationCorrect", "Is this confirmation note correct?")}
                      </div>
                      <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "0.82rem", margin: "3px 0 0 0", lineHeight: 1.4 }}>
                        {t("admin.isConfirmationCorrectSub", "Please review the details above. Clicking confirm will record the payment in the resort system and dispatch the note to the guest.")}
                      </p>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                    <button
                      type="button"
                      id="btn-confirm-correct-send"
                      disabled={confirmationIsSending}
                      onClick={() => handleConfirmAndSendNote({ whatsapp: true, email: true })}
                      className="btn-gold"
                      style={{
                        padding: "0.75rem 1.4rem",
                        fontSize: "0.88rem",
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        cursor: "pointer",
                      }}
                    >
                      <CheckCircle2 size={16} />
                      <span>
                        {confirmationIsSending
                          ? t("admin.sendingBtn", "Sending...")
                          : t("admin.confirmNoteCorrectSendBtn", "✓ Yes, Note is Correct — Confirm & Send")}
                      </span>
                    </button>

                    {confirmationPhone && (
                      <button
                        type="button"
                        disabled={confirmationIsSending}
                        onClick={() => handleConfirmAndSendNote({ whatsapp: true, email: false })}
                        style={{
                          background: "rgba(37, 211, 102, 0.2)",
                          border: "1px solid rgba(37, 211, 102, 0.5)",
                          color: "#4ade80",
                          borderRadius: "8px",
                          padding: "0.75rem 1.1rem",
                          fontSize: "0.82rem",
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        <MessageCircle size={15} />
                        <span>{t("admin.sendWaOnly", "WhatsApp Only")}</span>
                      </button>
                    )}

                    {confirmationEmail && (
                      <button
                        type="button"
                        disabled={confirmationIsSending}
                        onClick={() => handleConfirmAndSendNote({ whatsapp: false, email: true })}
                        style={{
                          background: "rgba(56, 189, 248, 0.2)",
                          border: "1px solid rgba(56, 189, 248, 0.5)",
                          color: "#7dd3fc",
                          borderRadius: "8px",
                          padding: "0.75rem 1.1rem",
                          fontSize: "0.82rem",
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        <Mail size={15} />
                        <span>{t("admin.sendEmailOnly", "Email Only")}</span>
                      </button>
                    )}

                    {(() => {
                      const gCalUrl = buildGoogleCalendarUrl(confirmationModalBooking);
                      const isInternalCal = gCalUrl?.startsWith("/admin/calendar");
                      return gCalUrl ? (
                        <a
                          href={gCalUrl}
                          target={isInternalCal ? undefined : "_blank"}
                          rel={isInternalCal ? undefined : "noopener noreferrer"}
                          style={{
                            background: "rgba(66, 133, 244, 0.18)",
                            border: "1px solid rgba(66, 133, 244, 0.5)",
                            color: "#93c5fd",
                            borderRadius: "8px",
                            padding: "0.75rem 1.1rem",
                            fontSize: "0.82rem",
                            fontWeight: 600,
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                          title={t("admin.saveToGoogleCalendar", "Save to Google Calendar")}
                        >
                          <Calendar size={15} />
                          <span>{t("admin.saveToGoogleCalendar", "Save to Google Calendar")}</span>
                        </a>
                      ) : null;
                    })()}

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(confirmationNoteText);
                        setCopiedNote(true);
                        setTimeout(() => setCopiedNote(false), 2000);
                      }}
                      style={{
                        background: "rgba(255,255,255,0.06)",
                        border: "1px solid var(--border-glass)",
                        color: "#fff",
                        borderRadius: "8px",
                        padding: "0.75rem 1rem",
                        fontSize: "0.82rem",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      {copiedNote ? <Check size={14} color="#4ade80" /> : <Copy size={14} />}
                      <span>{copiedNote ? t("admin.copiedBtn", "Copied!") : t("admin.copyNoteBtn", "Copy Note")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setConfirmationModalBooking(null);
                        setConfirmationFeedback(null);
                      }}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "var(--color-text-muted)",
                        padding: "0.75rem 1rem",
                        fontSize: "0.82rem",
                        cursor: "pointer",
                        marginLeft: "auto",
                      }}
                    >
                      {t("admin.cancelBtn", "Cancel")}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )) || null;
}
