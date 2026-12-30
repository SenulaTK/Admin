"use client";

import { ALL_CABANA_IDS, CABANA_SHORT_TYPES, checkAdminRoomOccupancy, getCabanaMaxCapacity, syncAdminRoomsConfig } from "../_lib/cabanas";
import { AlertTriangle, Bed, CheckCircle2, Minus, Plus, RefreshCw, Users, X } from "lucide-react";
import { DISCOUNT_PRESETS, clampDiscountPercentage } from "../../utils/discounts";
import { buildStayChangeDiff, detectStayConflicts } from "../../utils/adminOperations";
import { getRoomOccupancyLabel } from "../../utils/pricing";
import { motion } from "framer-motion";

export default function EditStayModal({
  allReservations,
  applyEditStayDiscount,
  calculateBookingTariff,
  editStayCheckIn,
  editStayCheckOut,
  editStayDiscountType,
  editStayDiscountVal,
  editStayEmail,
  editStayError,
  editStayExtraOption,
  editStayForce,
  editStayGuestName,
  editStayIsSaving,
  editStayMealPlan,
  editStayModalBooking,
  editStayNic,
  editStayNotes,
  editStayPax,
  editStayPhone,
  editStayPrice,
  editStayRoomMode,
  editStayRooms,
  editStayRoomsConfig,
  editStaySwapSource,
  getOccupiedRoomsByOtherBookings,
  handleSaveStayChanges,
  setEditStayCheckIn,
  setEditStayCheckOut,
  setEditStayDiscountType,
  setEditStayDiscountVal,
  setEditStayEmail,
  setEditStayError,
  setEditStayExtraOption,
  setEditStayForce,
  setEditStayGuestName,
  setEditStayMealPlan,
  setEditStayModalBooking,
  setEditStayNic,
  setEditStayNotes,
  setEditStayPax,
  setEditStayPhone,
  setEditStayPrice,
  setEditStayRoomMode,
  setEditStayRooms,
  setEditStayRoomsConfig,
  setEditStaySwapSource,
  t,
}) {
  return (editStayModalBooking && (() => {
            const b = editStayModalBooking;
            const diffNights = (() => {
              if (!editStayCheckIn || !editStayCheckOut || editStayCheckOut <= editStayCheckIn) return 0;
              const [y1, m1, d1] = editStayCheckIn.split("-").map(Number);
              const [y2, m2, d2] = editStayCheckOut.split("-").map(Number);
              return Math.max(0, Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000));
            })();
            const occupiedByOthers = getOccupiedRoomsByOtherBookings(b, editStayCheckIn, editStayCheckOut);

            return (
              <div
                style={{
                  position: "fixed",
                  inset: 0,
                  zIndex: 9999,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "16px",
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
                    maxWidth: "580px",
                    width: "100%",
                    maxHeight: "92vh",
                    overflowY: "auto",
                    borderRadius: "20px",
                    border: "1px solid var(--border-gold)",
                    background: "linear-gradient(145deg, #0b1c14 0%, #06110c 100%)",
                    boxShadow: "0 25px 60px rgba(0, 0, 0, 0.9)",
                    padding: "24px",
                  }}
                >
                  {/* Header */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "18px" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--color-gold)", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                          <Bed size={20} />
                          {t("admin.editBookingTitle", "Edit Booking")}
                        </h3>
                        <span style={{ fontSize: "0.78rem", background: "rgba(226, 185, 112, 0.15)", color: "var(--color-gold)", border: "1px solid var(--border-gold)", borderRadius: "6px", padding: "2px 8px", fontWeight: 600 }}>
                          {b.id}
                        </span>
                      </div>
                      <div style={{ fontSize: "0.85rem", color: "#e2e8f0", marginTop: "4px" }}>
                        {t("admin.guestLabel", "Guest:")} <strong>{editStayGuestName || b.guest?.fullName || t("admin.colGuest", "Guest")}</strong> ({editStayPhone || b.guest?.phone || t("admin.noPhoneLabel", "No phone")})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditStayModalBooking(null)}
                      disabled={editStayIsSaving}
                      style={{
                        background: "rgba(255,255,255,0.06)",
                        border: "1px solid var(--border-glass)",
                        borderRadius: "8px",
                        padding: "6px",
                        color: "var(--color-text-muted)",
                        cursor: "pointer",
                      }}
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <form onSubmit={(e) => handleSaveStayChanges(e, false)}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      {/* Guest Contact & Identity Details */}
                      <div
                        style={{
                          padding: "12px",
                          borderRadius: "12px",
                          background: "rgba(255,255,255,0.03)",
                          border: "1px solid var(--border-glass)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "10px",
                        }}
                      >
                        <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--color-gold)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                          {t("admin.guestDetailsHeading", "Guest Details")}
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "10px" }}>
                          <div>
                            <label htmlFor="edit-stay-guest-name" style={{ display: "block", fontSize: "0.74rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                              {t("admin.guestFullNamePlain", "Guest Full Name")}
                            </label>
                            <input
                              id="edit-stay-guest-name"
                              type="text"
                              className="admin-input"
                              value={editStayGuestName}
                              onChange={(e) => setEditStayGuestName(e.target.value)}
                              placeholder={t("admin.guestFullNamePlain", "Guest Full Name")}
                              style={{ width: "100%" }}
                            />
                          </div>
                          <div>
                            <label htmlFor="edit-stay-guest-phone" style={{ display: "block", fontSize: "0.74rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                              {t("admin.phoneWhatsappPlain", "Phone / WhatsApp")}
                            </label>
                            <input
                              id="edit-stay-guest-phone"
                              type="tel"
                              className="admin-input"
                              value={editStayPhone}
                              onChange={(e) => setEditStayPhone(e.target.value)}
                              placeholder="+94 77 123 4567"
                              style={{ width: "100%" }}
                            />
                          </div>
                          <div>
                            <label htmlFor="edit-stay-guest-email" style={{ display: "block", fontSize: "0.74rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                              {t("admin.emailAddressPlain", "Email Address")}
                            </label>
                            <input
                              id="edit-stay-guest-email"
                              type="email"
                              className="admin-input"
                              value={editStayEmail}
                              onChange={(e) => setEditStayEmail(e.target.value)}
                              placeholder="guest@example.com"
                              style={{ width: "100%" }}
                            />
                          </div>
                          <div>
                            <label htmlFor="edit-stay-guest-nic" style={{ display: "block", fontSize: "0.74rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                              {t("admin.nicPassportPlain", "NIC / Passport")}
                            </label>
                            <input
                              id="edit-stay-guest-nic"
                              type="text"
                              className="admin-input"
                              value={editStayNic}
                              onChange={(e) => setEditStayNic(e.target.value)}
                              placeholder={t("admin.nicOptional", "NIC / Passport No (Optional)")}
                              style={{ width: "100%" }}
                            />
                          </div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", paddingTop: "2px" }}>
                          <span style={{ fontSize: "0.74rem", color: "var(--color-text-muted)" }}>{t("admin.addOnLabel", "Add-On:")}</span>
                          {[
                            { id: "None", label: t("admin.optStandardShort", "Standard") },
                            { id: "BBQ", label: t("admin.optRiversideBbqShort", "Riverside BBQ") },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setEditStayExtraOption(opt.id)}
                              style={{
                                padding: "4px 10px",
                                borderRadius: "8px",
                                fontSize: "0.74rem",
                                fontWeight: 600,
                                cursor: "pointer",
                                border: editStayExtraOption === opt.id ? "1px solid var(--color-gold)" : "1px solid var(--border-glass)",
                                background: editStayExtraOption === opt.id ? "rgba(226, 185, 112, 0.2)" : "rgba(255,255,255,0.04)",
                                color: editStayExtraOption === opt.id ? "var(--color-gold)" : "var(--color-text-muted)",
                              }}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {/* Check-In and Check-Out Dates */}
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                        <div>
                          <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px", fontWeight: 600 }}>
                            {t("admin.checkInDateReq", "Check-In Date *")}
                          </label>
                          <input
                            type="date"
                            required
                            value={editStayCheckIn}
                            onChange={(e) => {
                              const nextCi = e.target.value;
                              setEditStayCheckIn(nextCi);
                              setEditStayError("");
                              setEditStayForce(false);
                              const activeCfg = syncAdminRoomsConfig(editStayRooms, editStayRoomsConfig);
                              const recalculated = calculateBookingTariff(
                                nextCi,
                                editStayCheckOut,
                                editStayRooms,
                                editStayPax,
                                b.package?.mealPlan || "BB",
                                b.package?.extraOption || "Normal",
                                activeCfg
                              );
                              if (recalculated > 0) setEditStayPrice(applyEditStayDiscount(recalculated));
                            }}
                            style={{
                              width: "100%",
                              background: "#0c1d15",
                              border: "1px solid var(--border-glass)",
                              borderRadius: "8px",
                              padding: "0.65rem 0.8rem",
                              color: "#fff",
                              fontSize: "0.88rem",
                              colorScheme: "dark",
                            }}
                          />
                        </div>
                        <div>
                          <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px", fontWeight: 600 }}>
                            {t("admin.checkOutDateReq", "Check-Out Date *")}
                          </label>
                          <input
                            type="date"
                            required
                            min={editStayCheckIn || undefined}
                            value={editStayCheckOut}
                            onChange={(e) => {
                              const nextCo = e.target.value;
                              setEditStayCheckOut(nextCo);
                              setEditStayError("");
                              setEditStayForce(false);
                              const activeCfg = syncAdminRoomsConfig(editStayRooms, editStayRoomsConfig);
                              const recalculated = calculateBookingTariff(
                                editStayCheckIn,
                                nextCo,
                                editStayRooms,
                                editStayPax,
                                b.package?.mealPlan || "BB",
                                b.package?.extraOption || "Normal",
                                activeCfg
                              );
                              if (recalculated > 0) setEditStayPrice(applyEditStayDiscount(recalculated));
                            }}
                            style={{
                              width: "100%",
                              background: "#0c1d15",
                              border: "1px solid var(--border-glass)",
                              borderRadius: "8px",
                              padding: "0.65rem 0.8rem",
                              color: "#fff",
                              fontSize: "0.88rem",
                              colorScheme: "dark",
                            }}
                          />
                        </div>
                      </div>

                      {/* Stay Duration Display */}
                      <div
                        style={{
                          background: diffNights > 0 ? "rgba(34, 197, 94, 0.1)" : "rgba(239, 68, 68, 0.1)",
                          border: diffNights > 0 ? "1px solid rgba(34, 197, 94, 0.3)" : "1px solid rgba(239, 68, 68, 0.3)",
                          borderRadius: "8px",
                          padding: "8px 12px",
                          fontSize: "0.82rem",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          color: diffNights > 0 ? "#86efac" : "#fca5a5",
                        }}
                      >
                        <span>
                          {diffNights > 0
                            ? `${t("admin.durationLabel", "Duration:")} ${diffNights} ${t("admin.nightsUnit", "Night(s)")} (${editStayCheckIn} ➔ ${editStayCheckOut})`
                            : t("admin.invalidDatesCheckout", "Invalid dates: Check-out must be after check-in.")}
                        </span>
                        <span style={{ fontSize: "0.76rem", color: "var(--color-text-muted)" }}>
                          {t("admin.allocatedShort", "Allocated:")} {editStayRooms.map((r) => `${t("admin.colCabana", "Cabana")} ${r}`).join(", ")}
                        </span>
                      </div>

                      {/* Cabana Room Allocation (1-6) */}
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", flexWrap: "wrap", gap: "8px" }}>
                          <label style={{ fontSize: "0.82rem", color: "var(--color-gold)", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}>
                            <Bed size={15} />
                            <span>{t("admin.assignPhysicalCabanasReq", "Assign Physical Cabana(s) (1–6) *")}</span>
                          </label>
                          <span style={{ fontSize: "0.75rem", color: "#4ade80", fontWeight: 600 }}>
                            {editStayRooms.length} {t("admin.selectedLabel", "Selected:")} {editStayRooms.map((r) => `${t("admin.colCabana", "Cabana")} ${r}`).join(", ")}
                          </span>
                        </div>

                        <div className="admin-room-tabs" role="tablist" aria-label="Edit stay room mode">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={editStayRoomMode === "change"}
                            className={`admin-room-tab ${editStayRoomMode === "change" ? "active" : ""}`}
                            onClick={() => {
                              setEditStayRoomMode("change");
                              setEditStaySwapSource(null);
                            }}
                          >
                            <span>⇄</span>
                            <span>{t("admin.roomModeChange", "Change")}</span>
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={editStayRoomMode === "add"}
                            className={`admin-room-tab ${editStayRoomMode === "add" ? "active" : ""}`}
                            onClick={() => {
                              setEditStayRoomMode("add");
                              setEditStaySwapSource(null);
                            }}
                          >
                            <Plus size={14} />
                            <span>{t("admin.roomModeAdd", "Add / Remove")}</span>
                          </button>
                        </div>

                        <div style={{ fontSize: "0.74rem", color: editStaySwapSource ? "var(--color-gold)" : "var(--color-text-muted)", marginBottom: "8px", fontWeight: editStaySwapSource ? 600 : 400 }}>
                          {editStayRoomMode === "change"
                            ? editStayRooms.length === 1
                              ? t("admin.roomSwapHintSingle", "Tap any cabana to replace the current room")
                              : editStaySwapSource
                              ? `${t("admin.roomSwapPickingTarget", "Now tap the new cabana to replace Cabana")} ${editStaySwapSource}`
                              : t("admin.roomSwapHintMulti", "Tap an assigned cabana first, then tap the new cabana to swap")
                            : t("admin.roomAddHint", "Tap cabanas to add or remove from this booking")}
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))", gap: "6px" }}>
                          {ALL_CABANA_IDS.map((roomId) => {
                            const isSelected = editStayRooms.includes(roomId);
                            const isSwapSource = editStayRoomMode === "change" && editStaySwapSource === roomId;
                            const otherHolder = occupiedByOthers.get(roomId);
                            return (
                              <button
                                key={roomId}
                                type="button"
                                onClick={() => {
                                  let nextRooms = editStayRooms;
                                  let baseConfigForSync = editStayRoomsConfig;

                                  if (editStayRoomMode === "change") {
                                    if (editStayRooms.length === 1) {
                                      if (editStayRooms.includes(roomId)) return;
                                      const oldId = editStayRooms[0];
                                      nextRooms = [roomId];
                                      baseConfigForSync = editStayRoomsConfig.map((r) =>
                                        Number(r.cabanaId) === oldId ? { ...r, cabanaId: roomId } : r
                                      );
                                    } else if (editStayRooms.includes(roomId)) {
                                      setEditStaySwapSource((prev) => (prev === roomId ? null : roomId));
                                      return;
                                    } else if (editStaySwapSource && editStayRooms.includes(editStaySwapSource)) {
                                      const oldId = editStaySwapSource;
                                      nextRooms = editStayRooms
                                        .map((id) => (id === oldId ? roomId : id))
                                        .sort((a, b) => a - b);
                                      baseConfigForSync = editStayRoomsConfig.map((r) =>
                                        Number(r.cabanaId) === oldId ? { ...r, cabanaId: roomId } : r
                                      );
                                      setEditStaySwapSource(null);
                                    } else {
                                      return;
                                    }
                                  } else {
                                    nextRooms = editStayRooms.includes(roomId)
                                      ? editStayRooms.length > 1
                                        ? editStayRooms.filter((id) => id !== roomId)
                                        : editStayRooms
                                      : [...editStayRooms, roomId].sort((a, b) => a - b);
                                  }

                                  setEditStayRooms(nextRooms);
                                  const nextConfig = syncAdminRoomsConfig(nextRooms, baseConfigForSync);
                                  setEditStayRoomsConfig(nextConfig);
                                  const nextTotalPax = nextConfig.reduce(
                                    (s, r) => s + (Number(r.adults) || 0) + (Number(r.children6to11) || 0) + (Number(r.childrenUnder5) || 0),
                                    0
                                  );
                                  setEditStayPax(nextTotalPax);
                                  const recalculated = calculateBookingTariff(
                                    editStayCheckIn,
                                    editStayCheckOut,
                                    nextRooms,
                                    nextTotalPax,
                                    editStayMealPlan || b.package?.mealPlan || "BB",
                                    b.package?.extraOption || "Normal",
                                    nextConfig
                                  );
                                  if (recalculated > 0) setEditStayPrice(applyEditStayDiscount(recalculated));
                                  setEditStayError("");
                                  setEditStayForce(false);
                                }}
                                style={{
                                  padding: "8px 10px",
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
                                    ? "rgba(34, 197, 94, 0.22)"
                                    : otherHolder
                                    ? "rgba(239, 68, 68, 0.12)"
                                    : "rgba(0,0,0,0.35)",
                                  color: "#fff",
                                  transition: "all 0.15s ease",
                                }}
                              >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 700, fontSize: "0.8rem", color: isSwapSource ? "var(--color-gold)" : isSelected ? "#4ade80" : "#fff" }}>
                                  <span>{t("admin.colCabana", "Cabana")} {roomId}</span>
                                  <span>{isSwapSource ? `⇄ ${t("admin.swappingBadge", "Swapping")}` : isSelected ? `✓ ${t("admin.assignedBadge", "Assigned")}` : otherHolder ? `⚠️ ${t("admin.takenBadge", "Taken")}` : t("admin.openBadge", "Open")}</span>
                                </div>
                                <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", marginTop: "2px" }}>
                                  {CABANA_SHORT_TYPES[roomId]}
                                </div>
                                {otherHolder && (
                                  <div style={{ fontSize: "0.66rem", color: "#fca5a5", marginTop: "2px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                    {t("admin.heldByLabel", "Held by:")} {otherHolder}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Per-Cabana Guests Breakdown: Adults, Kids (6-11), Kids (0-5) */}
                      <div>
                        {(() => {
                          const activeConfig = syncAdminRoomsConfig(editStayRooms, editStayRoomsConfig);
                          const totalAdults = activeConfig.reduce((s, r) => s + (Number(r.adults) || 0), 0);
                          const totalKids611 = activeConfig.reduce((s, r) => s + (Number(r.children6to11) || 0), 0);
                          const totalKids05 = activeConfig.reduce((s, r) => s + (Number(r.childrenUnder5) || 0), 0);
                          const totalGuests = totalAdults + totalKids611 + totalKids05;

                          const updateEditRoomField = (idx, field, nextVal) => {
                            const updated = activeConfig.map((r, i) =>
                              i === idx ? { ...r, [field]: Math.max(field === "adults" ? 1 : 0, nextVal) } : { ...r }
                            );
                            const check = checkAdminRoomOccupancy(updated[idx]);
                            if (!check.valid) return;
                            setEditStayRoomsConfig(updated);
                            const newTotalPax = updated.reduce(
                              (s, r) => s + (Number(r.adults) || 0) + (Number(r.children6to11) || 0) + (Number(r.childrenUnder5) || 0),
                              0
                            );
                            setEditStayPax(newTotalPax);
                            setEditStayError("");
                            const recalculated = calculateBookingTariff(
                              editStayCheckIn,
                              editStayCheckOut,
                              editStayRooms,
                              newTotalPax,
                              b.package?.mealPlan || "BB",
                              b.package?.extraOption || "Normal",
                              updated
                            );
                            if (recalculated > 0) {
                              setEditStayPrice(applyEditStayDiscount(recalculated));
                            }
                          };

                          return (
                            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
                                <label style={{ fontSize: "0.82rem", color: "var(--color-gold)", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}>
                                  <Users size={15} />
                                  <span>{t("admin.guestsChildrenPerCabana", "Guests & Children per Cabana *")}</span>
                                </label>
                                <span style={{ fontSize: "0.75rem", color: "#fff", background: "rgba(226, 185, 112, 0.14)", border: "1px solid var(--border-gold)", borderRadius: "999px", padding: "2px 10px", fontWeight: 600 }}>
                                  {t("admin.totalLabel", "Total:")} {totalGuests} ({totalAdults}A{totalKids611 > 0 ? `, ${totalKids611}C 6–11` : ""}{totalKids05 > 0 ? `, ${totalKids05}I 0–5` : ""})
                                </span>
                              </div>

                              {activeConfig.map((rm, rIdx) => {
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
                                      background: "rgba(0, 0, 0, 0.35)",
                                      border: "1px solid rgba(255, 255, 255, 0.12)",
                                      borderRadius: "10px",
                                      padding: "10px 12px",
                                    }}
                                  >
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", fontSize: "0.78rem" }}>
                                      <strong style={{ color: "#4ade80" }}>
                                        {t("admin.colCabana", "Cabana")} {rm.cabanaId} ({getRoomOccupancyLabel(rm.type, rm.adults, rm.children6to11, rm.childrenUnder5)})
                                      </strong>
                                      <span style={{ color: "var(--color-text-muted)", fontSize: "0.72rem" }}>
                                        Std {baseCap} pax (+1 {t("admin.childMaxLabel", "child max")})
                                      </span>
                                    </div>

                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
                                      {/* Adults */}
                                      <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "6px 8px" }}>
                                        <div style={{ fontSize: "0.72rem", color: "#fff", fontWeight: 600, marginBottom: "4px", display: "flex", justifyContent: "space-between" }}>
                                          <span>{t("admin.adultsShort", "Adults")}</span>
                                          <span style={{ color: "var(--color-gold)", fontSize: "0.66rem" }}>12+</span>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                          <button
                                            type="button"
                                            disabled={(rm.adults || 1) <= 1}
                                            onClick={() => updateEditRoomField(rIdx, "adults", (rm.adults || 1) - 1)}
                                            style={{
                                              width: "28px",
                                              height: "28px",
                                              borderRadius: "6px",
                                              border: "1px solid var(--border-glass)",
                                              background: (rm.adults || 1) <= 1 ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.08)",
                                              color: (rm.adults || 1) <= 1 ? "rgba(255,255,255,0.2)" : "#fff",
                                              cursor: (rm.adults || 1) <= 1 ? "not-allowed" : "pointer",
                                              display: "flex",
                                              alignItems: "center",
                                              justifyContent: "center",
                                            }}
                                          >
                                            <Minus size={13} />
                                          </button>
                                          <span style={{ fontSize: "0.95rem", fontWeight: 700, color: "#fff" }}>{rm.adults || 1}</span>
                                          <button
                                            type="button"
                                            disabled={!canAddAdult}
                                            onClick={() => updateEditRoomField(rIdx, "adults", (rm.adults || 1) + 1)}
                                            style={{
                                              width: "28px",
                                              height: "28px",
                                              borderRadius: "6px",
                                              border: "1px solid var(--border-glass)",
                                              background: !canAddAdult ? "rgba(255,255,255,0.02)" : "rgba(226, 185, 112, 0.18)",
                                              color: !canAddAdult ? "rgba(255,255,255,0.2)" : "var(--color-gold)",
                                              cursor: !canAddAdult ? "not-allowed" : "pointer",
                                              display: "flex",
                                              alignItems: "center",
                                              justifyContent: "center",
                                            }}
                                          >
                                            <Plus size={13} />
                                          </button>
                                        </div>
                                      </div>

                                      {/* Kids 6-11 */}
                                      <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "6px 8px", opacity: !canAddKid611 && (rm.children6to11 || 0) === 0 ? 0.38 : 1, transition: "opacity 0.15s ease" }}>
                                        <div style={{ fontSize: "0.72rem", color: "#fff", fontWeight: 600, marginBottom: "4px", display: "flex", justifyContent: "space-between" }}>
                                          <span>{t("admin.kidsShort", "Kids")}</span>
                                          <span style={{ color: !canAddKid611 && (rm.children6to11 || 0) === 0 ? "#fca5a5" : "var(--color-text-muted)", fontSize: "0.66rem" }}>
                                            {!canAddKid611 && (rm.children6to11 || 0) === 0 ? t("admin.maxShort", "Max") : "6–11y"}
                                          </span>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                          <button
                                            type="button"
                                            disabled={(rm.children6to11 || 0) <= 0}
                                            onClick={() => updateEditRoomField(rIdx, "children6to11", (rm.children6to11 || 0) - 1)}
                                            style={{
                                              width: "28px",
                                              height: "28px",
                                              borderRadius: "6px",
                                              border: "1px solid var(--border-glass)",
                                              background: (rm.children6to11 || 0) <= 0 ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.08)",
                                              color: (rm.children6to11 || 0) <= 0 ? "rgba(255,255,255,0.2)" : "#fff",
                                              cursor: (rm.children6to11 || 0) <= 0 ? "not-allowed" : "pointer",
                                              display: "flex",
                                              alignItems: "center",
                                              justifyContent: "center",
                                            }}
                                          >
                                            <Minus size={13} />
                                          </button>
                                          <span style={{ fontSize: "0.95rem", fontWeight: 700, color: "#fff" }}>{rm.children6to11 || 0}</span>
                                          <button
                                            type="button"
                                            disabled={!canAddKid611}
                                            onClick={() => updateEditRoomField(rIdx, "children6to11", (rm.children6to11 || 0) + 1)}
                                            style={{
                                              width: "28px",
                                              height: "28px",
                                              borderRadius: "6px",
                                              border: "1px solid var(--border-glass)",
                                              background: !canAddKid611 ? "rgba(255,255,255,0.02)" : "rgba(226, 185, 112, 0.18)",
                                              color: !canAddKid611 ? "rgba(255,255,255,0.2)" : "var(--color-gold)",
                                              cursor: !canAddKid611 ? "not-allowed" : "pointer",
                                              display: "flex",
                                              alignItems: "center",
                                              justifyContent: "center",
                                            }}
                                          >
                                            <Plus size={13} />
                                          </button>
                                        </div>
                                      </div>

                                      {/* Kids 0-5 (Free) */}
                                      <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "6px 8px", opacity: !canAddKid05 && (rm.childrenUnder5 || 0) === 0 ? 0.38 : 1, transition: "opacity 0.15s ease" }}>
                                        <div style={{ fontSize: "0.72rem", color: "#fff", fontWeight: 600, marginBottom: "4px", display: "flex", justifyContent: "space-between" }}>
                                          <span>{t("admin.kidsShort", "Kids")}</span>
                                          <span style={{ color: !canAddKid05 && (rm.childrenUnder5 || 0) === 0 ? "#fca5a5" : "#4ade80", fontSize: "0.66rem", fontWeight: 700 }}>
                                            {!canAddKid05 && (rm.childrenUnder5 || 0) === 0 ? t("admin.maxShort", "Max") : t("admin.free05", "0–5 Free")}
                                          </span>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                          <button
                                            type="button"
                                            disabled={(rm.childrenUnder5 || 0) <= 0}
                                            onClick={() => updateEditRoomField(rIdx, "childrenUnder5", (rm.childrenUnder5 || 0) - 1)}
                                            style={{
                                              width: "28px",
                                              height: "28px",
                                              borderRadius: "6px",
                                              border: "1px solid var(--border-glass)",
                                              background: (rm.childrenUnder5 || 0) <= 0 ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.08)",
                                              color: (rm.childrenUnder5 || 0) <= 0 ? "rgba(255,255,255,0.2)" : "#fff",
                                              cursor: (rm.childrenUnder5 || 0) <= 0 ? "not-allowed" : "pointer",
                                              display: "flex",
                                              alignItems: "center",
                                              justifyContent: "center",
                                            }}
                                          >
                                            <Minus size={13} />
                                          </button>
                                          <span style={{ fontSize: "0.95rem", fontWeight: 700, color: "#fff" }}>{rm.childrenUnder5 || 0}</span>
                                          <button
                                            type="button"
                                            disabled={!canAddKid05}
                                            onClick={() => updateEditRoomField(rIdx, "childrenUnder5", (rm.childrenUnder5 || 0) + 1)}
                                            style={{
                                              width: "28px",
                                              height: "28px",
                                              borderRadius: "6px",
                                              border: "1px solid var(--border-glass)",
                                              background: !canAddKid05 ? "rgba(255,255,255,0.02)" : "rgba(74, 222, 128, 0.18)",
                                              color: !canAddKid05 ? "rgba(255,255,255,0.2)" : "#4ade80",
                                              cursor: !canAddKid05 ? "not-allowed" : "pointer",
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
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>

                      {/* Total Price & Recalculate Button */}
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                          <label style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", fontWeight: 600 }}>
                            {t("admin.totalPriceLkr", "Total Price (LKR)")}
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const activeCfg = syncAdminRoomsConfig(editStayRooms, editStayRoomsConfig);
                              const calculated = calculateBookingTariff(
                                editStayCheckIn,
                                editStayCheckOut,
                                editStayRooms,
                                editStayPax,
                                b.package?.mealPlan || "BB",
                                b.package?.extraOption || "Normal",
                                activeCfg
                              );
                              if (calculated > 0) {
                                setEditStayPrice(applyEditStayDiscount(calculated));
                              }
                            }}
                            style={{
                              background: "rgba(226, 185, 112, 0.15)",
                              border: "1px solid var(--border-gold)",
                              borderRadius: "6px",
                              padding: "2px 8px",
                              fontSize: "0.74rem",
                              color: "var(--color-gold)",
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                            title={t("admin.recalcStandardTariff", "Recalculate Standard Tariff")}
                          >
                            <RefreshCw size={11} />
                            <span>{t("admin.recalcStandardTariff", "Recalculate Standard Tariff")}</span>
                          </button>
                        </div>

                        <div style={{ marginBottom: "10px" }}>
                          <label style={{ display: "block", fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                            {t("admin.mealPlanLabel", "Meal Plan")}
                          </label>
                          <select
                            value={editStayMealPlan}
                            onChange={(e) => {
                              const nextPlan = e.target.value;
                              setEditStayMealPlan(nextPlan);
                              const recalculated = calculateBookingTariff(
                                editStayCheckIn,
                                editStayCheckOut,
                                editStayRooms,
                                editStayPax,
                                nextPlan,
                                b.package?.extraOption || "Normal",
                                editStayRoomsConfig
                              );
                              if (recalculated > 0) setEditStayPrice(applyEditStayDiscount(recalculated));
                            }}
                            style={{
                              width: "100%",
                              background: "#0c1d15",
                              border: "1px solid var(--border-glass)",
                              borderRadius: "8px",
                              padding: "0.6rem 0.8rem",
                              color: "#fff",
                              fontSize: "0.88rem",
                            }}
                          >
                            <option value="RO">{t("admin.optRO", "RO (Cabana Only)")}</option>
                            <option value="BB">{t("admin.optBB", "BB (Bed & Breakfast)")}</option>
                            <option value="HB">{t("admin.optHB", "HB (Half Board)")}</option>
                            <option value="FB">{t("admin.optFB", "FB (Full Board)")}</option>
                          </select>
                        </div>

                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center", margin: "0 0 8px" }}>
                          <span style={{ fontSize: "0.76rem", color: "var(--color-gold)", fontWeight: 600 }}>{t("admin.discountLabel", "Discount:")}</span>
                          {DISCOUNT_PRESETS.map((btn) => {
                            const active = btn.type === "none" ? editStayDiscountType === "none"
                              : editStayDiscountType === btn.type && (btn.type === "custom" || editStayDiscountVal === btn.pct);
                            return (
                              <button key={btn.label} type="button"
                                onClick={() => {
                                  const base = calculateBookingTariff(editStayCheckIn, editStayCheckOut, editStayRooms, editStayPax, editStayMealPlan, b.package?.extraOption || "Normal", syncAdminRoomsConfig(editStayRooms, editStayRoomsConfig));
                                  const pct = btn.type === "custom" && editStayDiscountType === "custom" ? editStayDiscountVal : btn.pct;
                                  setEditStayDiscountType(btn.type);
                                  setEditStayDiscountVal(pct);
                                  if (base > 0) setEditStayPrice(Math.max(0, Math.round(base * (1 - pct / 100))));
                                }}
                                style={{ padding: "4px 8px", borderRadius: "6px", fontSize: "0.72rem", cursor: "pointer",
                                  fontWeight: active ? 600 : 400,
                                  border: active ? "1px solid var(--color-gold)" : "1px solid rgba(255,255,255,0.12)",
                                  background: active ? "rgba(226,185,112,0.25)" : "rgba(255,255,255,0.04)",
                                  color: active ? "#fff" : "var(--color-text-muted)" }}>
                                {btn.label}
                              </button>
                            );
                          })}
                          {editStayDiscountType === "custom" && (
                            <input type="number" min={1} max={100} value={editStayDiscountVal}
                              onChange={(e) => {
                                const pct = clampDiscountPercentage(e.target.value);
                                const base = calculateBookingTariff(editStayCheckIn, editStayCheckOut, editStayRooms, editStayPax, editStayMealPlan, b.package?.extraOption || "Normal", syncAdminRoomsConfig(editStayRooms, editStayRoomsConfig));
                                setEditStayDiscountVal(pct);
                                if (base > 0) setEditStayPrice(Math.max(0, Math.round(base * (1 - pct / 100))));
                              }}
                              style={{ width: "70px", background: "#08150f", border: "1px solid var(--border-glass)", borderRadius: "6px", padding: "4px 8px", color: "#fff", fontSize: "0.82rem" }} />
                          )}
                        </div>
                        <input type="text" placeholder={t("admin.notesSpecialReq", "Notes / Special Requests")} value={editStayNotes}
                          onChange={(e) => setEditStayNotes(e.target.value)}
                          style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.5rem 0.8rem", color: "#fff", fontSize: "0.85rem", margin: "0 0 8px" }} />
                        <div style={{ position: "relative" }}>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={editStayPrice}
                            onChange={(e) => setEditStayPrice(Number(e.target.value))}
                            style={{
                              width: "100%",
                              background: "#0c1d15",
                              border: "1px solid var(--border-glass)",
                              borderRadius: "8px",
                              padding: "0.65rem 0.8rem",
                              color: "var(--color-gold)",
                              fontSize: "1rem",
                              fontWeight: 700,
                            }}
                          />
                        </div>
                        <div style={{ fontSize: "0.73rem", color: "var(--color-text-muted)", marginTop: "4px" }}>
                          {t("admin.mealPlanLabel", "Meal Plan")}: <strong>{editStayMealPlan || "BB"}</strong>
                          {b.package?.extraOption === "BBQ" ? " + BBQ" : ""} · ({editStayRooms.map(r => `${t("admin.colCabana", "Cabana")} ${r}`).join(", ")})
                        </div>
                      </div>

                      {/* Live Pre-Save Conflict Detector & Change Summary */}
                      {(() => {
                        const liveConflicts = detectStayConflicts({
                          checkIn: editStayCheckIn,
                          checkOut: editStayCheckOut,
                          selectedRooms: editStayRooms,
                          allReservations,
                          excludeBookingId: b.id,
                        });
                        const changeDiffs = buildStayChangeDiff(b, {
                          checkIn: editStayCheckIn,
                          checkOut: editStayCheckOut,
                          rooms: editStayRooms,
                          totalPax: editStayPax,
                          mealPlan: editStayMealPlan,
                          totalPrice: editStayPrice,
                        });
                        return (
                          <>
                            {liveConflicts.length > 0 && (
                              <div
                                style={{
                                  marginBottom: "10px",
                                  padding: "10px 12px",
                                  borderRadius: "8px",
                                  background: "rgba(239, 68, 68, 0.14)",
                                  border: "1px solid rgba(239, 68, 68, 0.45)",
                                  color: "#fca5a5",
                                  fontSize: "0.78rem",
                                  lineHeight: 1.5,
                                }}
                              >
                                <strong>⚠️ {t("admin.liveConflictDetected", "Live Conflict Detected")} ({liveConflicts.length}):</strong>{" "}
                                {liveConflicts
                                  .slice(0, 3)
                                  .map((c) => `${t("admin.colCabana", "Cabana")} ${c.cabanaId} (${c.date}) — ${c.conflictBookingId} - ${c.conflictGuest}`)
                                  .join(" • ")}
                                {liveConflicts.length > 3 ? ` (+${liveConflicts.length - 3})` : ""}
                              </div>
                            )}
                            {changeDiffs.length > 0 && (
                              <div
                                style={{
                                  marginBottom: "10px",
                                  padding: "10px 12px",
                                  borderRadius: "8px",
                                  background: "rgba(226, 185, 112, 0.08)",
                                  border: "1px solid rgba(226, 185, 112, 0.28)",
                                  fontSize: "0.77rem",
                                  color: "#e2e8f0",
                                }}
                              >
                                <div style={{ fontWeight: 700, color: "var(--color-gold)", marginBottom: "4px" }}>
                                  {t("admin.reviewChangesBeforeSaving", "Review Changes Before Saving:")}
                                </div>
                                {changeDiffs.map((d) => (
                                  <div key={d.label} style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                    <span style={{ color: "var(--color-text-muted)" }}>{d.label}:</span>
                                    <span style={{ textDecoration: "line-through", opacity: 0.65 }}>{d.before}</span>
                                    <span>→</span>
                                    <strong style={{ color: "#86efac" }}>{d.after}</strong>
                                  </div>
                                ))}
                              </div>
                            )}
                          </>
                        );
                      })()}

                      {/* Error & Conflict Warning Banner */}
                      {editStayError && (
                        <div
                          style={{
                            background: "rgba(239, 68, 68, 0.15)",
                            border: "1px solid rgba(239, 68, 68, 0.4)",
                            borderRadius: "10px",
                            padding: "12px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "8px",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#fca5a5", fontSize: "0.85rem", fontWeight: 600 }}>
                            <AlertTriangle size={18} />
                            <span>{editStayError}</span>
                          </div>
                          {editStayForce && (
                            <div style={{ fontSize: "0.76rem", color: "#fecaca" }}>
                              {t("admin.forceOverrideHint", "If you are sure you want to shift dates despite a cabana overlap, click below to override and save.")}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
                        <button
                          type="button"
                          onClick={() => setEditStayModalBooking(null)}
                          disabled={editStayIsSaving}
                          style={{
                            background: "rgba(255,255,255,0.06)",
                            border: "1px solid var(--border-glass)",
                            borderRadius: "8px",
                            padding: "0.65rem 1.1rem",
                            color: "var(--color-text-muted)",
                            fontSize: "0.85rem",
                            cursor: "pointer",
                          }}
                        >
                          {t("admin.cancelBtn", "Cancel")}
                        </button>

                        {editStayForce ? (
                          <button
                            type="button"
                            disabled={editStayIsSaving}
                            onClick={(e) => handleSaveStayChanges(e, true)}
                            style={{
                              background: "linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)",
                              border: "1px solid #f87171",
                              borderRadius: "8px",
                              padding: "0.65rem 1.3rem",
                              color: "#fff",
                              fontSize: "0.88rem",
                              fontWeight: 700,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <AlertTriangle size={15} />
                            <span>{editStayIsSaving ? t("admin.savingBtn", "Saving...") : t("admin.forceOverrideSave", "Force Override & Save")}</span>
                          </button>
                        ) : (
                          <button
                            type="submit"
                            disabled={editStayIsSaving || diffNights <= 0}
                            className="btn-gold"
                            style={{
                              padding: "0.65rem 1.3rem",
                              fontSize: "0.88rem",
                              fontWeight: 700,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <CheckCircle2 size={16} />
                            <span>{editStayIsSaving ? t("admin.savingBtn", "Saving...") : t("admin.saveStayPaxBtn", "Save Stay & Pax")}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </form>
                </motion.div>
              </div>
            );
          })()) || null;
}
