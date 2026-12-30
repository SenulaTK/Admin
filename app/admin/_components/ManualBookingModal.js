"use client";

import { ALL_CABANA_IDS, CABANA_NAMES, checkAdminRoomOccupancy, getCabanaMaxCapacity, isoDate, syncAdminRoomsConfig } from "../_lib/cabanas";
import { AlertTriangle, Ban, Calendar, Check, Clock, Mail, MessageCircle, Minus, Plus, Send, Tag, X } from "lucide-react";
import InteractiveCalendar from "../../components/InteractiveCalendar";
import { clampDiscountPercentage } from "../../utils/discounts";
import { calculateAdditionalAdultsNightlyPrice, getRoomOccupancyLabel } from "../../utils/pricing";
import { motion } from "framer-motion";

export default function ManualBookingModal({
  blockedDates,
  bookedData,
  getOccupiedRoomsByOtherBookings,
  handleCreateManualBooking,
  manualActiveCalendarField,
  manualAdditionalAdults = 0,
  manualCheckIn,
  manualCheckOut,
  manualDateWarning,
  manualDiscountType,
  manualDiscountVal,
  manualEmail,
  manualError,
  manualExtra,
  manualGuestName,
  manualMealPlan,
  manualNic,
  manualNotes,
  manualPhone,
  manualPrice,
  manualRooms,
  manualRoomsConfig,
  manualSaving,
  manualStatus,
  pricingSettings = null,
  setManualActiveCalendarField,
  setManualAdditionalAdults,
  setManualCheckIn,
  setManualCheckOut,
  setManualDateWarning,
  setManualDiscountType,
  setManualDiscountVal,
  setManualEmail,
  setManualExtra,
  setManualGuestName,
  setManualMealPlan,
  setManualNic,
  setManualNotes,
  setManualPax,
  setManualPhone,
  setManualPrice,
  setManualRooms,
  setManualRoomsConfig,
  setManualStatus,
  setShowManualModal,
  showManualModal,
  t,
}) {
  return (showManualModal && (
            <div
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
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="glass-panel"
                style={{
                  maxWidth: "660px",
                  width: "100%",
                  maxHeight: "92vh",
                  overflowY: "auto",
                  borderRadius: "20px",
                  border: "1px solid var(--border-gold)",
                  background: "linear-gradient(145deg, #0b1c14 0%, #06110c 100%)",
                  padding: "24px",
                  position: "relative",
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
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

                <h3 style={{ fontSize: "1.3rem", color: "#fff", margin: "0 0 4px 0" }}>
                  {t("admin.manualModalTitle", "Create Walk-In / Phone Reservation")}
                </h3>
                <p style={{ color: "var(--color-text-muted)", fontSize: "0.82rem", marginBottom: "1.2rem" }}>
                  {t("admin.manualModalDesc", "Directly record a reservation using the live availability calendar and hold or lock selected cabanas.")}
                </p>

                <form onSubmit={handleCreateManualBooking} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                        {t("admin.guestFullName", "Guest Full Name *")}
                      </label>
                      <input
                        type="text"
                        required
                        value={manualGuestName}
                        onChange={(e) => setManualGuestName(e.target.value)}
                        placeholder="e.g. Kasun Perera"
                        style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.65rem 0.8rem", color: "#fff", fontSize: "0.88rem" }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                        {t("admin.phoneWhatsapp", "Phone / WhatsApp *")}
                      </label>
                      <input
                        type="text"
                        required
                        value={manualPhone}
                        onChange={(e) => setManualPhone(e.target.value)}
                        placeholder="e.g. +94 77 123 4567"
                        style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.65rem 0.8rem", color: "#fff", fontSize: "0.88rem" }}
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                        {t("admin.emailOptional", "Email Address (Optional)")}
                      </label>
                      <input
                        type="email"
                        value={manualEmail}
                        onChange={(e) => setManualEmail(e.target.value)}
                        placeholder="e.g. guest@example.com"
                        style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.65rem 0.8rem", color: "#fff", fontSize: "0.88rem" }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                        {t("admin.nicOptional", "NIC / Passport No (Optional)")}
                      </label>
                      <input
                        type="text"
                        value={manualNic}
                        onChange={(e) => setManualNic(e.target.value)}
                        placeholder="e.g. 951234567V or N1234567"
                        style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.65rem 0.8rem", color: "#fff", fontSize: "0.88rem" }}
                      />
                    </div>
                  </div>

                  {/* Standard Public Interactive Live Calendar for Walk-In / Phone Dates */}
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", flexWrap: "wrap", gap: "6px" }}>
                      <label style={{ fontSize: "0.82rem", fontWeight: 600, color: "#fff", display: "flex", alignItems: "center", gap: "6px" }}>
                        <Calendar size={15} style={{ color: "var(--color-gold)" }} />
                        <span>{t("admin.selectStayDatesCal", "Select Stay Dates on Live Calendar *")}</span>
                      </label>
                    </div>

                    {manualDateWarning && (
                      <div
                        style={{
                          background: "rgba(239, 68, 68, 0.16)",
                          border: "1px solid rgba(239, 68, 68, 0.45)",
                          color: "#fecaca",
                          padding: "8px 12px",
                          borderRadius: "10px",
                          marginBottom: "10px",
                          fontSize: "0.8rem",
                          fontWeight: 600,
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <AlertTriangle size={15} style={{ color: "#ef4444", flexShrink: 0 }} />
                        <span>{manualDateWarning}</span>
                      </div>
                    )}

                    <InteractiveCalendar
                      checkIn={manualCheckIn}
                      checkOut={manualCheckOut}
                      blockedDates={blockedDates}
                      bookedData={bookedData}
                      activeField={manualActiveCalendarField}
                      onActiveFieldChange={setManualActiveCalendarField}
                      onSelectDates={(newCi, newCo) => {
                        setManualDateWarning("");
                        setManualCheckIn(newCi);
                        setManualCheckOut(newCo);
                        if (newCi && newCo && newCo > newCi) {
                          const occMap = getOccupiedRoomsByOtherBookings(null, newCi, newCo);
                          const openRooms = ALL_CABANA_IDS.filter((id) => !occMap.has(id));
                          setManualRooms((prev) => {
                            const validPrev = prev.filter((id) => !occMap.has(id));
                            const nextRooms =
                              validPrev.length > 0
                                ? validPrev
                                : openRooms.length > 0
                                ? [openRooms[0]]
                                : prev;
                            const synced = syncAdminRoomsConfig(nextRooms, manualRoomsConfig);
                            setManualRoomsConfig(synced);
                            const nextTotal = synced.reduce(
                              (s, r) => s + (Number(r.adults) || 0) + (Number(r.children6to11) || 0) + (Number(r.childrenUnder5) || 0),
                              0
                            );
                            setManualPax(nextTotal);
                            return nextRooms;
                          });
                        }
                      }}
                      onBlockedDateClick={(dateStr, isBetween) => {
                        setManualDateWarning(
                          isBetween
                            ? `⚠️ Date ${dateStr} within that range is fully booked across all 6 cabanas.`
                            : `⚠️ Date ${dateStr} is already fully booked across all 6 cabanas.`
                        );
                        setTimeout(() => setManualDateWarning(""), 4500);
                      }}
                    />

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginTop: "10px" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "0.74rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                          {t("admin.checkInDateReq", "Check-In Date *")}
                        </label>
                        <input
                          type="date"
                          required
                          value={manualCheckIn}
                          onFocus={() => setManualActiveCalendarField("checkIn")}
                          onChange={(e) => {
                            const val = e.target.value;
                            setManualCheckIn(val);
                            if (val && (!manualCheckOut || manualCheckOut <= val)) {
                              const [y, m, d] = val.split("-").map(Number);
                              setManualCheckOut(isoDate(new Date(y, m - 1, d + 1)));
                            }
                          }}
                          style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.55rem 0.75rem", color: "#fff", fontSize: "0.84rem", colorScheme: "dark" }}
                        />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: "0.74rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                          {t("admin.checkOutDateReq", "Check-Out Date *")}
                        </label>
                        <input
                          type="date"
                          required
                          min={manualCheckIn}
                          value={manualCheckOut}
                          onFocus={() => setManualActiveCalendarField("checkOut")}
                          onChange={(e) => setManualCheckOut(e.target.value)}
                          style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.55rem 0.75rem", color: "#fff", fontSize: "0.84rem", colorScheme: "dark" }}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "6px" }}>
                      {t("admin.selectCabanasAlloc", "Select Cabana(s) to Allocate *")}
                    </label>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px" }}>
                      {(() => {
                        const occupiedMap =
                          manualCheckIn && manualCheckOut && manualCheckOut > manualCheckIn
                            ? getOccupiedRoomsByOtherBookings(null, manualCheckIn, manualCheckOut)
                            : new Map();
                        return ALL_CABANA_IDS.map((id) => {
                          const active = manualRooms.includes(id);
                          const occupiedBy = occupiedMap.get(id);
                          const isDisabledBooked = Boolean(occupiedBy && !active);
                          return (
                            <button
                              key={id}
                              type="button"
                              disabled={isDisabledBooked}
                              onClick={() => {
                                if (isDisabledBooked) return;
                                setManualRooms((prev) => {
                                  const nextRooms = prev.includes(id)
                                    ? prev.length > 1
                                      ? prev.filter((x) => x !== id)
                                      : prev
                                    : [...prev, id].sort((a, b) => a - b);
                                  const synced = syncAdminRoomsConfig(nextRooms, manualRoomsConfig);
                                  setManualRoomsConfig(synced);
                                  const nextTotal = synced.reduce(
                                    (s, r) => s + (Number(r.adults) || 0) + (Number(r.children6to11) || 0) + (Number(r.childrenUnder5) || 0),
                                    0
                                  );
                                  setManualPax(nextTotal);
                                  return nextRooms;
                                });
                              }}
                              title={occupiedBy ? `Unavailable — booked by: ${occupiedBy}` : "Available for selected dates"}
                              style={{
                                padding: "7px 8px",
                                borderRadius: "8px",
                                fontSize: "0.75rem",
                                cursor: isDisabledBooked ? "not-allowed" : "pointer",
                                opacity: isDisabledBooked ? 0.55 : 1,
                                border: active
                                  ? "1.5px solid var(--color-gold)"
                                  : occupiedBy
                                  ? "1px solid rgba(239, 68, 68, 0.45)"
                                  : "1px solid var(--border-glass)",
                                background: active
                                  ? "rgba(226, 185, 112, 0.22)"
                                  : occupiedBy
                                  ? "rgba(239, 68, 68, 0.09)"
                                  : "rgba(255,255,255,0.03)",
                                color: active ? "#fff" : occupiedBy ? "#fca5a5" : "var(--color-text-muted)",
                                fontWeight: active ? 600 : 400,
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "2px",
                              }}
                            >
                              <span>{CABANA_NAMES[id]}</span>
                              {occupiedBy && (
                                <span style={{ fontSize: "0.63rem", color: "#fca5a5" }}>
                                  ⚠️ {t("admin.statusBooked", "Booked")}
                                </span>
                              )}
                            </button>
                          );
                        });
                      })()}
                    </div>
                  </div>

                  {/* Per-Cabana Adults & Children Breakdown for Walk-In / Phone Booking */}
                  {(() => {
                    const activeManualCfg = syncAdminRoomsConfig(manualRooms, manualRoomsConfig);
                    const totalAdults = activeManualCfg.reduce((s, r) => s + (Number(r.adults) || 0), 0);
                    const totalKids611 = activeManualCfg.reduce((s, r) => s + (Number(r.children6to11) || 0), 0);
                    const totalKids05 = activeManualCfg.reduce((s, r) => s + (Number(r.childrenUnder5) || 0), 0);
                    const safeExtraAdults = Math.max(0, Math.floor(Number(manualAdditionalAdults) || 0));
                    const totalGuests = totalAdults + safeExtraAdults + totalKids611 + totalKids05;
                    const manualNights =
                      manualCheckIn && manualCheckOut && manualCheckOut > manualCheckIn
                        ? Math.max(
                            1,
                            Math.round(
                              (new Date(manualCheckOut + "T00:00:00") - new Date(manualCheckIn + "T00:00:00")) /
                                86400000
                            )
                          )
                        : 1;
                    const additionalAdultsCalc = calculateAdditionalAdultsNightlyPrice({
                      additionalAdults: safeExtraAdults,
                      mealPlan: manualMealPlan,
                      extraOption: manualExtra,
                      pricingSettings,
                    });

                    const updateManualRoomField = (idx, field, nextVal) => {
                      const updated = activeManualCfg.map((r, i) =>
                        i === idx ? { ...r, [field]: Math.max(field === "adults" ? 1 : 0, nextVal) } : { ...r }
                      );
                      if (!checkAdminRoomOccupancy(updated[idx]).valid) return;
                      setManualRoomsConfig(updated);
                      const newTotal =
                        updated.reduce(
                          (s, r) => s + (Number(r.adults) || 0) + (Number(r.children6to11) || 0) + (Number(r.childrenUnder5) || 0),
                          0
                        ) + safeExtraAdults;
                      setManualPax(newTotal);
                    };

                    const updateManualAdditionalAdults = (nextVal) => {
                      const clamped = Math.min(30, Math.max(0, Math.floor(Number(nextVal) || 0)));
                      if (typeof setManualAdditionalAdults === "function") {
                        setManualAdditionalAdults(clamped);
                      }
                      setManualPax(totalAdults + totalKids611 + totalKids05 + clamped);
                    };

                    return (
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
                          <label style={{ fontSize: "0.78rem", color: "var(--color-gold)", fontWeight: 700 }}>
                            {t("admin.guestsChildrenPerCabana", "Guests & Children per Cabana *")}
                          </label>
                          <span style={{ fontSize: "0.72rem", color: "#fff", background: "rgba(226, 185, 112, 0.14)", border: "1px solid var(--border-gold)", borderRadius: "999px", padding: "2px 8px", fontWeight: 600 }}>
                            {t("admin.totalLabel", "Total:")} {totalGuests} ({totalAdults}A{safeExtraAdults > 0 ? ` + ${safeExtraAdults} Extra A` : ""}{totalKids611 > 0 ? `, ${totalKids611}C 6–11` : ""}{totalKids05 > 0 ? `, ${totalKids05}I 0–5` : ""})
                          </span>
                        </div>

                        {activeManualCfg.map((rm, rIdx) => {
                          const baseCap = getCabanaMaxCapacity(rm.cabanaId);
                          const canAddAdult =
                            (rm.adults || 1) < baseCap &&
                            checkAdminRoomOccupancy({ ...rm, adults: (rm.adults || 1) + 1 }).valid;
                          const canAddKid611 = checkAdminRoomOccupancy({
                            ...rm,
                            children6to11: (rm.children6to11 || 0) + 1,
                          }).valid;
                          const canAddKid05 = checkAdminRoomOccupancy({
                            ...rm,
                            childrenUnder5: (rm.childrenUnder5 || 0) + 1,
                          }).valid;

                          return (
                            <div
                              key={rm.cabanaId}
                              style={{
                                background: "rgba(0, 0, 0, 0.3)",
                                border: "1px solid var(--border-glass)",
                                borderRadius: "8px",
                                padding: "8px 10px",
                              }}
                            >
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.74rem", marginBottom: "6px" }}>
                                <strong style={{ color: "#4ade80" }}>{t("admin.colCabana", "Cabana")} {rm.cabanaId} ({getRoomOccupancyLabel(rm.type, rm.adults, rm.children6to11, rm.childrenUnder5)})</strong>
                                <span style={{ color: "var(--color-text-muted)", fontSize: "0.68rem" }}>Std {baseCap} pax (+1 {t("admin.childMaxLabel", "child max")})</span>
                              </div>
                              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px" }}>
                                {/* Adults (12+) */}
                                <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "6px 7px" }}>
                                  <div style={{ fontSize: "0.7rem", fontWeight: 600, color: "#fff", marginBottom: "4px" }}>{t("admin.adults12Plus", "Adults (12+)")}</div>
                                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                    <button type="button" disabled={(rm.adults || 1) <= 1} onClick={() => updateManualRoomField(rIdx, "adults", (rm.adults || 1) - 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(255,255,255,0.06)", color: "#fff", cursor: (rm.adults || 1) <= 1 ? "not-allowed" : "pointer", opacity: (rm.adults || 1) <= 1 ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Minus size={13} /></button>
                                    <strong style={{ fontSize: "0.92rem", color: "#fff" }}>{rm.adults || 1}</strong>
                                    <button type="button" disabled={!canAddAdult} onClick={() => updateManualRoomField(rIdx, "adults", (rm.adults || 1) + 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(226, 185, 112, 0.16)", color: "var(--color-gold)", cursor: !canAddAdult ? "not-allowed" : "pointer", opacity: !canAddAdult ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={13} /></button>
                                  </div>
                                </div>
                                {/* Kids (6–11) */}
                                <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "6px 7px", opacity: !canAddKid611 && (rm.children6to11 || 0) === 0 ? 0.38 : 1, transition: "opacity 0.15s ease" }}>
                                  <div style={{ fontSize: "0.7rem", fontWeight: 600, color: "#fff", marginBottom: "4px" }}>{t("admin.kids6to11", "Kids (6–11)")}</div>
                                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                    <button type="button" disabled={(rm.children6to11 || 0) <= 0} onClick={() => updateManualRoomField(rIdx, "children6to11", (rm.children6to11 || 0) - 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(255,255,255,0.06)", color: "#fff", cursor: (rm.children6to11 || 0) <= 0 ? "not-allowed" : "pointer", opacity: (rm.children6to11 || 0) <= 0 ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Minus size={13} /></button>
                                    <strong style={{ fontSize: "0.92rem", color: "#fff" }}>{rm.children6to11 || 0}</strong>
                                    <button type="button" disabled={!canAddKid611} onClick={() => updateManualRoomField(rIdx, "children6to11", (rm.children6to11 || 0) + 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(226, 185, 112, 0.16)", color: "var(--color-gold)", cursor: !canAddKid611 ? "not-allowed" : "pointer", opacity: !canAddKid611 ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={13} /></button>
                                  </div>
                                </div>
                                {/* Kids (0–5) Free */}
                                <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "6px 7px", opacity: !canAddKid05 && (rm.childrenUnder5 || 0) === 0 ? 0.38 : 1, transition: "opacity 0.15s ease" }}>
                                  <div style={{ fontSize: "0.7rem", fontWeight: 600, color: "#4ade80", marginBottom: "4px" }}>{t("admin.kids0to5", "Kids (0–5)")}</div>
                                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                    <button type="button" disabled={(rm.childrenUnder5 || 0) <= 0} onClick={() => updateManualRoomField(rIdx, "childrenUnder5", (rm.childrenUnder5 || 0) - 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(255,255,255,0.06)", color: "#fff", cursor: (rm.childrenUnder5 || 0) <= 0 ? "not-allowed" : "pointer", opacity: (rm.childrenUnder5 || 0) <= 0 ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Minus size={13} /></button>
                                    <strong style={{ fontSize: "0.92rem", color: "#fff" }}>{rm.childrenUnder5 || 0}</strong>
                                    <button type="button" disabled={!canAddKid05} onClick={() => updateManualRoomField(rIdx, "childrenUnder5", (rm.childrenUnder5 || 0) + 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(74, 222, 128, 0.16)", color: "#4ade80", cursor: !canAddKid05 ? "not-allowed" : "pointer", opacity: !canAddKid05 ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={13} /></button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {/* Additional Adults (Meals Only — Admin Only, for large groups) */}
                        <div
                          style={{
                            background: "rgba(226, 185, 112, 0.06)",
                            border: "1px solid rgba(226, 185, 112, 0.28)",
                            borderRadius: "8px",
                            padding: "9px 11px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "10px",
                            flexWrap: "wrap",
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                              <strong style={{ fontSize: "0.78rem", color: "var(--color-gold)" }}>
                                {t("admin.additionalAdultsLabel", "Additional Adults (Meals Only)")}
                              </strong>
                              <span
                                style={{
                                  fontSize: "0.64rem",
                                  fontWeight: 700,
                                  textTransform: "uppercase",
                                  letterSpacing: "0.04em",
                                  padding: "1px 6px",
                                  borderRadius: "999px",
                                  background: "rgba(226, 185, 112, 0.16)",
                                  border: "1px solid rgba(226, 185, 112, 0.35)",
                                  color: "var(--color-gold)",
                                }}
                              >
                                {t("admin.adminOnlyBadge", "Admin Only")}
                              </span>
                            </div>
                            <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", marginTop: "2px" }}>
                              {additionalAdultsCalc.mealRatePerAdult > 0 ? (
                                <>
                                  {manualMealPlan}: Rs. {additionalAdultsCalc.mealRatePerAdult.toLocaleString()} / adult / night
                                  {additionalAdultsCalc.bbqRatePerAdult > 0
                                    ? ` + Rs. ${additionalAdultsCalc.bbqRatePerAdult.toLocaleString()} BBQ`
                                    : ""}
                                  {safeExtraAdults > 0
                                    ? ` · +Rs. ${(additionalAdultsCalc.totalPerNight * manualNights).toLocaleString()} total`
                                    : ""}
                                  {" · "}Additional adults share existing beds
                                </>
                              ) : (
                                <>
                                  {t("admin.additionalAdultsRoHint", "Meals only · No meal charge on RO")}
                                  {additionalAdultsCalc.bbqRatePerAdult > 0
                                    ? ` (+Rs. ${additionalAdultsCalc.bbqRatePerAdult.toLocaleString()} BBQ / adult)`
                                    : ""}
                                  {" · "}Additional adults share existing beds
                                </>
                              )}
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
                            <button
                              type="button"
                              aria-label={t("admin.decreaseAdditionalAdults", "Decrease additional adults")}
                              disabled={safeExtraAdults <= 0}
                              onClick={() => updateManualAdditionalAdults(safeExtraAdults - 1)}
                              style={{
                                width: "28px",
                                height: "28px",
                                borderRadius: "6px",
                                border: "1px solid var(--border-glass)",
                                background: "rgba(255,255,255,0.06)",
                                color: "#fff",
                                cursor: safeExtraAdults <= 0 ? "not-allowed" : "pointer",
                                opacity: safeExtraAdults <= 0 ? 0.3 : 1,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Minus size={13} />
                            </button>
                            <strong style={{ fontSize: "0.95rem", color: "#fff", minWidth: "20px", textAlign: "center" }}>
                              {safeExtraAdults}
                            </strong>
                            <button
                              type="button"
                              aria-label={t("admin.increaseAdditionalAdults", "Increase additional adults")}
                              disabled={safeExtraAdults >= 30}
                              onClick={() => updateManualAdditionalAdults(safeExtraAdults + 1)}
                              style={{
                                width: "28px",
                                height: "28px",
                                borderRadius: "6px",
                                border: "1px solid var(--border-glass)",
                                background: "rgba(226, 185, 112, 0.16)",
                                color: "var(--color-gold)",
                                cursor: safeExtraAdults >= 30 ? "not-allowed" : "pointer",
                                opacity: safeExtraAdults >= 30 ? 0.3 : 1,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                        {t("admin.mealPlanLabel", "Meal Plan")}
                      </label>
                      <select
                        value={manualMealPlan}
                        onChange={(e) => setManualMealPlan(e.target.value)}
                        style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.65rem 0.8rem", color: "#fff", fontSize: "0.88rem" }}
                      >
                        <option value="RO">{t("admin.optRO", "RO (Cabana Only)")}</option>
                        <option value="BB">{t("admin.optBB", "BB (Bed & Breakfast)")}</option>
                        <option value="HB">{t("admin.optHB", "HB (Half Board)")}</option>
                        <option value="FB">{t("admin.optFB", "FB (Full Board)")}</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                        {t("admin.culinaryAddonLabel", "Culinary Add-on")}
                      </label>
                      <select
                        value={manualExtra}
                        onChange={(e) => setManualExtra(e.target.value)}
                        style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.65rem 0.8rem", color: "#fff", fontSize: "0.88rem" }}
                      >
                        <option value="Normal">{t("admin.optStandardTrad", "Standard Traditional")}</option>
                        <option value="BBQ">{t("admin.optBbqNight", "Riverside Charcoal BBQ Night")}</option>
                      </select>
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                      <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                        {t("admin.totalPriceLkr", "Total Price (LKR)")}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={manualPrice}
                        onChange={(e) => setManualPrice(Number(e.target.value))}
                        style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.65rem 0.8rem", color: "var(--color-gold)", fontWeight: 700, fontSize: "0.95rem" }}
                      />
                    </div>
                  </div>

                  {/* Friends / Promotional Discount Bar */}
                  <div
                    style={{
                      background: "linear-gradient(135deg, rgba(226, 185, 112, 0.08) 0%, rgba(12, 29, 21, 0.7) 100%)",
                      border: "1px solid rgba(226, 185, 112, 0.3)",
                      borderRadius: "10px",
                      padding: "10px 12px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <Tag size={15} style={{ color: "var(--color-gold)" }} />
                        <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--color-gold)" }}>
                          {t("admin.friendsFamilyDiscount", "Friends & Family Discount")}
                        </span>
                      </div>

                      {/* Quick preset discount pills */}
                      <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                        {[
                          { label: t("admin.discNone", "None"), type: "none", pct: 0 },
                          { label: t("admin.disc10Off", "10% Off"), type: "friends", pct: 10 },
                          { label: t("admin.disc15Friends", "15% Friends"), type: "friends", pct: 15 },
                          { label: t("admin.disc20Friends", "20% Friends"), type: "friends", pct: 20 },
                          { label: t("admin.discCustom", "Custom"), type: "custom", pct: manualDiscountVal || 25 },
                        ].map((btn) => {
                          const isActive =
                            btn.type === "none"
                              ? manualDiscountType === "none"
                              : manualDiscountType === btn.type && (btn.type === "custom" || manualDiscountVal === btn.pct);
                          return (
                            <button
                              key={btn.label}
                              type="button"
                              onClick={() => {
                                setManualDiscountType(btn.type);
                                setManualDiscountVal(btn.pct);
                              }}
                              style={{
                                padding: "4px 8px",
                                borderRadius: "6px",
                                fontSize: "0.72rem",
                                fontWeight: isActive ? 600 : 400,
                                cursor: "pointer",
                                border: isActive
                                  ? "1px solid var(--color-gold)"
                                  : "1px solid rgba(255, 255, 255, 0.12)",
                                background: isActive
                                  ? "rgba(226, 185, 112, 0.25)"
                                  : "rgba(255, 255, 255, 0.04)",
                                color: isActive ? "#fff" : "var(--color-text-muted)",
                                transition: "all 0.15s ease",
                              }}
                            >
                              {btn.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {manualDiscountType === "custom" && (
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "2px" }}>
                        <span style={{ fontSize: "0.76rem", color: "var(--color-text-muted)" }}>
                          {t("admin.customDiscountPct", "Custom Discount (%):")}
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={manualDiscountVal}
                          onChange={(e) => {
                            setManualDiscountVal(clampDiscountPercentage(e.target.value));
                          }}
                          style={{
                            width: "70px",
                            background: "#08150f",
                            border: "1px solid var(--border-glass)",
                            borderRadius: "6px",
                            padding: "4px 8px",
                            color: "#fff",
                            fontSize: "0.82rem",
                          }}
                        />
                        <span style={{ fontSize: "0.74rem", color: "#86efac" }}>
                          ✓ {t("admin.adjustedTo", "Adjusted to")} Rs. {Number(manualPrice || 0).toLocaleString()} LKR
                        </span>
                      </div>
                    )}

                    {manualDiscountType !== "none" && manualDiscountVal > 0 && manualDiscountType !== "custom" && (
                      <div style={{ fontSize: "0.74rem", color: "#86efac", display: "flex", alignItems: "center", gap: "5px" }}>
                        <span>✓ {manualDiscountVal}% {t("admin.discountAppliedMsg", "discount applied to total price.")}</span>
                        <span style={{ color: "var(--color-text-muted)" }}>
                          ({t("admin.taggedFriendsFamily", "Will be tagged in booking note as Friends & Family")})
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                      {t("admin.notesSpecialReq", "Notes / Special Requests")}
                    </label>
                    <input
                      type="text"
                      value={manualNotes}
                      onChange={(e) => setManualNotes(e.target.value)}
                      placeholder={t("admin.notesPlaceholder", "Advance paid, dietary preferences, arrival time...")}
                      style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.65rem 0.8rem", color: "#fff", fontSize: "0.88rem" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "6px" }}>
                      {t("admin.bookingStatusLabel", "Booking Status")}
                    </label>
                    <div
                      style={{
                        display: "inline-flex",
                        background: "rgba(0,0,0,0.45)",
                        border: "1px solid var(--border-glass)",
                        borderRadius: "10px",
                        padding: "3px",
                        gap: "4px",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setManualStatus("pending")}
                        title={t("admin.statusPending", "Pending")}
                        style={{
                          background: manualStatus === "pending" ? "rgba(226, 185, 112, 0.28)" : "transparent",
                          border: manualStatus === "pending" ? "1px solid var(--color-gold)" : "1px solid transparent",
                          color: manualStatus === "pending" ? "var(--color-gold)" : "var(--color-text-muted)",
                          fontWeight: manualStatus === "pending" ? 700 : 500,
                          borderRadius: "7px",
                          padding: "6px 12px",
                          fontSize: "0.78rem",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          transition: "all 0.15s ease",
                        }}
                      >
                        <Clock size={13} />
                        <span>{t("admin.statusPending", "Pending")}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setManualStatus("confirmed")}
                        title={t("admin.statusConfirmed", "Confirmed")}
                        style={{
                          background: manualStatus === "confirmed" ? "rgba(34, 197, 94, 0.28)" : "transparent",
                          border: manualStatus === "confirmed" ? "1px solid #22c55e" : "1px solid transparent",
                          color: manualStatus === "confirmed" ? "#4ade80" : "var(--color-text-muted)",
                          fontWeight: manualStatus === "confirmed" ? 700 : 500,
                          borderRadius: "7px",
                          padding: "6px 12px",
                          fontSize: "0.78rem",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          transition: "all 0.15s ease",
                        }}
                      >
                        <Check size={13} />
                        <span>{t("admin.statusConfirmed", "Confirmed")}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setManualStatus("cancelled")}
                        title={t("admin.statusCancelled", "Cancelled")}
                        style={{
                          background: manualStatus === "cancelled" ? "rgba(239, 68, 68, 0.25)" : "transparent",
                          border: manualStatus === "cancelled" ? "1px solid #ef4444" : "1px solid transparent",
                          color: manualStatus === "cancelled" ? "#fca5a5" : "var(--color-text-muted)",
                          fontWeight: manualStatus === "cancelled" ? 700 : 500,
                          borderRadius: "7px",
                          padding: "6px 12px",
                          fontSize: "0.78rem",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          transition: "all 0.15s ease",
                        }}
                      >
                        <Ban size={13} />
                        <span>{t("admin.statusCancelled", "Cancelled")}</span>
                      </button>
                    </div>
                  </div>

                  {/* Direct Inquiry Note Dispatch Option when Booking Status is Pending */}
                  {manualStatus === "pending" && (
                    <div
                      style={{
                        background: "linear-gradient(135deg, rgba(226, 185, 112, 0.12) 0%, rgba(12, 29, 21, 0.85) 100%)",
                        border: "1px solid rgba(226, 185, 112, 0.45)",
                        borderRadius: "12px",
                        padding: "12px 14px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--color-gold)", fontSize: "0.82rem", fontWeight: 700 }}>
                        <Send size={14} />
                        <span>{t("admin.sendPendingInquiryDirect", "Send Pending Inquiry Note Directly to Guest")}</span>
                      </div>
                      <p style={{ margin: 0, fontSize: "0.75rem", color: "var(--color-text-muted)", lineHeight: 1.45 }}>
                        {t("admin.sendPendingInquiryDirectSub", "Save this provisional hold and immediately dispatch the official Inquiry Note to the guest's WhatsApp number and/or email address:")}
                      </p>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "2px" }}>
                        <button
                          type="button"
                          disabled={manualSaving}
                          onClick={(ev) => handleCreateManualBooking(ev, { whatsapp: true, email: true })}
                          className="btn-gold"
                          style={{
                            padding: "0.55rem 1rem",
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            cursor: manualSaving ? "wait" : "pointer",
                          }}
                        >
                          <Send size={13} />
                          <span>{manualSaving ? t("admin.savingSendingBtn", "Saving & Sending...") : t("admin.saveSendWaEmail", "Save & Send (WhatsApp + Email)")}</span>
                        </button>

                        <button
                          type="button"
                          disabled={manualSaving}
                          onClick={(ev) => handleCreateManualBooking(ev, { whatsapp: true, email: false })}
                          style={{
                            background: "rgba(37, 211, 102, 0.18)",
                            border: "1px solid rgba(37, 211, 102, 0.5)",
                            color: "#4ade80",
                            borderRadius: "8px",
                            padding: "0.55rem 0.9rem",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            cursor: manualSaving ? "wait" : "pointer",
                          }}
                        >
                          <MessageCircle size={13} />
                          <span>{t("admin.saveWaInquiry", "Save & WhatsApp Inquiry")}</span>
                        </button>

                        <button
                          type="button"
                          disabled={manualSaving || !manualEmail.trim()}
                          onClick={(ev) => handleCreateManualBooking(ev, { whatsapp: false, email: true })}
                          title={!manualEmail.trim() ? t("admin.enterEmailHint", "Enter guest email address above to send via email") : t("admin.saveEmailInquiry", "Save & Email Inquiry")}
                          style={{
                            background: "rgba(56, 189, 248, 0.16)",
                            border: "1px solid rgba(56, 189, 248, 0.45)",
                            color: "#7dd3fc",
                            borderRadius: "8px",
                            padding: "0.55rem 0.9rem",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            opacity: !manualEmail.trim() ? 0.45 : 1,
                            cursor: manualSaving || !manualEmail.trim() ? "not-allowed" : "pointer",
                          }}
                        >
                          <Mail size={13} />
                          <span>{t("admin.saveEmailInquiry", "Save & Email Inquiry")}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {manualError && (
                    <div style={{ color: "#fca5a5", fontSize: "0.82rem", background: "rgba(239,68,68,0.12)", padding: "8px 12px", borderRadius: "8px", border: "1px solid rgba(239,68,68,0.3)" }}>
                      ⚠️ {manualError}
                    </div>
                  )}

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "0.5rem" }}>
                    <button
                      type="button"
                      onClick={() => setShowManualModal(false)}
                      style={{ background: "transparent", border: "1px solid var(--border-glass)", color: "var(--color-text-muted)", borderRadius: "8px", padding: "0.65rem 1.2rem", cursor: "pointer" }}
                    >
                      {t("admin.cancelBtn", "Cancel")}
                    </button>
                    <button
                      type="submit"
                      disabled={manualSaving}
                      className="btn-gold"
                      style={{ padding: "0.65rem 1.4rem" }}
                    >
                      {manualSaving
                        ? t("admin.savingBtn", "Saving...")
                        : manualStatus === "pending"
                        ? t("admin.savePendingOnly", "Save as Pending Only")
                        : manualStatus === "cancelled"
                        ? t("admin.saveAsCancelled", "Save as Cancelled")
                        : t("admin.confirmAndLockCabanas", "Confirm & Lock Cabana(s)")}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )) || null;
}
