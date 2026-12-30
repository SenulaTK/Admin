"use client";

import { CABANA_NAMES } from "../_lib/cabanas";
import { Printer, X } from "lucide-react";
import { motion } from "framer-motion";
import { useLanguage } from "../../context/LanguageContext";

export default function VoucherModal({
  isVisitor = false,
  setVoucherBooking,
  voucherBooking,
}) {
  const { t } = useLanguage();
  const baseTotal = Math.max(0, Number(voucherBooking?.pricing?.totalPrice || 0));
  const rawDiscount = voucherBooking?.pricing?.discountAmount ?? voucherBooking?.pricing?.discount ?? 0;
  const discountAmount = Math.min(baseTotal, Math.max(0, Number(rawDiscount) || 0));
  const discountReason = String(voucherBooking?.pricing?.discountReason || "").trim();
  const hasDiscount = discountAmount > 0;
  const totalPrice = Math.max(0, baseTotal - discountAmount);

  const paymentObj = voucherBooking?.payment || null;
  const paymentStatusLower = String(paymentObj?.status || "").toLowerCase();
  const isFullPayment =
    paymentStatusLower.includes("full") &&
    !paymentStatusLower.includes("advance") &&
    Number(paymentObj?.balanceDue || 0) <= 0;

  let advancePaid = 0;
  let balanceDue = totalPrice;

  if (paymentObj && paymentObj.amount !== undefined && paymentObj.amount !== null && paymentObj.amount !== "") {
    advancePaid = Math.max(0, Number(paymentObj.amount) || 0);
    if (!hasDiscount && paymentObj.balanceDue !== undefined && paymentObj.balanceDue !== null && paymentObj.balanceDue !== "") {
      balanceDue = Math.max(0, Number(paymentObj.balanceDue) || 0);
    } else if (isFullPayment && !hasDiscount) {
      balanceDue = 0;
    } else {
      balanceDue = Math.max(0, totalPrice - advancePaid);
    }
  } else {
    const rawAdvance = voucherBooking?.pricing?.amountPaid ?? voucherBooking?.pricing?.advanceAmount;
    advancePaid = rawAdvance !== undefined && rawAdvance !== null && rawAdvance !== ""
      ? Math.max(0, Number(rawAdvance) || 0)
      : 0;
    balanceDue = Math.max(0, totalPrice - advancePaid);
  }
  const showAdvanceDetails = !isVisitor;

  return (voucherBooking && (
            <div
              className="printable-voucher-overlay"
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "20px",
                background: "rgba(0, 0, 0, 0.82)",
                backdropFilter: "blur(6px)",
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass-panel printable-voucher-card"
                style={{
                  maxWidth: "560px",
                  width: "100%",
                  maxHeight: "92vh",
                  overflowY: "auto",
                  borderRadius: "20px",
                  border: "1px solid var(--border-gold)",
                  background: "#08150e",
                  padding: "28px",
                  position: "relative",
                }}
              >
                <button
                  type="button"
                  onClick={() => setVoucherBooking(null)}
                  className="no-print"
                  style={{ position: "absolute", top: "16px", right: "16px", background: "transparent", border: "none", color: "#fff", cursor: "pointer" }}
                >
                  <X size={20} />
                </button>

                <div style={{ textAlign: "center", borderBottom: "1px solid rgba(226,185,112,0.3)", paddingBottom: "14px", marginBottom: "16px" }}>
                  <div style={{ color: "var(--color-gold)", fontSize: "0.75rem", letterSpacing: "0.2em", textTransform: "uppercase", fontWeight: 600 }}>
                    Your Property • Your City
                  </div>
                  <h3 className="font-serif" style={{ fontSize: "1.6rem", color: "#fff", margin: "4px 0" }}>
                    {t("admin.voucherTitle", "Official Reservation Bill")}
                  </h3>
                  <div style={{ fontSize: "0.85rem", color: "#4ade80", fontWeight: 600 }}>
                    Ref: {voucherBooking.id} • {(voucherBooking.status || "confirmed").toUpperCase()}
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "0.88rem", marginBottom: "20px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--color-text-muted)" }}>{t("admin.primaryGuest", "Primary Guest:")}</span>
                    <strong style={{ color: "#fff" }}>{voucherBooking.guest?.fullName}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--color-text-muted)" }}>{t("admin.contactPhone", "Contact Phone:")}</span>
                    <span style={{ color: "#fff" }}>{voucherBooking.guest?.phone}</span>
                  </div>
                  {voucherBooking.guest?.nicOrPassport && (
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--color-text-muted)" }}>{t("admin.nicPassport", "NIC / Passport:")}</span>
                      <span style={{ color: "#fff" }}>{voucherBooking.guest.nicOrPassport}</span>
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--color-text-muted)" }}>{t("admin.checkInDate", "Check-In Date:")}</span>
                    <strong style={{ color: "#fff" }}>{voucherBooking.stay?.checkIn} (2:00 PM)</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--color-text-muted)" }}>{t("admin.checkOutDate", "Check-Out Date:")}</span>
                    <strong style={{ color: "#fff" }}>{voucherBooking.stay?.checkOut} (12:00 Noon)</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--color-text-muted)" }}>{t("admin.allocatedCabanas", "Allocated Cabanas:")}</span>
                    <strong style={{ color: "var(--color-gold)" }}>
                      {(voucherBooking.allocatedRooms || []).map((id) => CABANA_NAMES[id] || `Room ${id}`).join(", ")}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--color-text-muted)" }}>{t("admin.mealPlanPackage", "Meal Plan & Package:")}</span>
                    <span style={{ color: "#fff" }}>
                      {voucherBooking.package?.mealPlan || "BB"}
                      {voucherBooking.package?.extraOption === "BBQ" ? " + Riverside BBQ" : ""}
                    </span>
                  </div>

                  {/* Bill Financial Breakdown: Total, Discount, Advance, Balance */}
                  <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: "10px", fontSize: "1.02rem" }}>
                    <strong style={{ color: "#fff" }}>{t("admin.voucherTotal", "Total:")}</strong>
                    <strong style={{ color: "var(--color-gold)" }}>
                      Rs. {baseTotal.toLocaleString()} LKR
                    </strong>
                  </div>
                  {showAdvanceDetails && (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.95rem" }}>
                        <span style={{ color: hasDiscount ? "#4ade80" : "var(--color-text-muted)" }}>
                          {t("admin.voucherDiscountLabel", "Discount")}
                          {hasDiscount && discountReason ? ` — ${discountReason}` : ""}:
                        </span>
                        <strong style={{ color: hasDiscount ? "#4ade80" : "#e5e7eb" }}>
                          {hasDiscount ? `- Rs. ${discountAmount.toLocaleString()} LKR` : "Rs. 0 LKR"}
                        </strong>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.95rem" }}>
                        <span style={{ color: "var(--color-text-muted)" }}>{t("admin.voucherAdvancePaid", "Advance:")}</span>
                        <strong style={{ color: "#4ade80" }}>
                          Rs. {advancePaid.toLocaleString()} LKR
                        </strong>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px dashed rgba(255,255,255,0.14)", paddingTop: "8px", fontSize: "1.02rem" }}>
                        <strong style={{ color: "#fff" }}>{t("admin.voucherBalanceDue", "Balance:")}</strong>
                        <strong style={{ color: balanceDue > 0 ? "#fbbf24" : "#4ade80" }}>
                          Rs. {balanceDue.toLocaleString()} LKR
                        </strong>
                      </div>
                    </>
                  )}
                </div>

                <div className="no-print" style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="btn-gold"
                    style={{ padding: "0.65rem 1.3rem" }}
                  >
                    <Printer size={15} />
                    <span>{t("admin.printSavePdf", "Print / Save PDF")}</span>
                  </button>
                </div>
              </motion.div>
            </div>
          )) || null;
}
