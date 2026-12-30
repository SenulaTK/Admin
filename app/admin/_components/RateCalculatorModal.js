"use client";

import { useEffect, useMemo, useState } from "react";
import { Calculator, Check, Copy, Minus, Plus, RotateCcw, Tag, X } from "lucide-react";
import { motion } from "framer-motion";
import {
  ALL_CABANA_IDS,
  CABANA_NAMES,
  checkAdminRoomOccupancy,
  getCabanaMaxCapacity,
  getCabanaType,
  syncAdminRoomsConfig,
} from "../_lib/cabanas";
import { buildRateCalculationQuoteText } from "../_lib/guestMessages";
import {
  calculateAdditionalAdultsNightlyPrice,
  calculateRoomNightlyPrice,
  getRoomOccupancyLabel,
} from "../../utils/pricing";
import { clampDiscountPercentage } from "../../utils/discounts";
import { useLanguage } from "../../context/LanguageContext";

const DEFAULT_ROOMS = [1];
const DEFAULT_ROOMS_CONFIG = [{ cabanaId: 1, type: "Triple", adults: 2, children6to11: 0, childrenUnder5: 0 }];

export default function RateCalculatorModal({
  isOpen,
  onClose,
  pricingSettings = null,
}) {
  const { t } = useLanguage();
  const [selectedRooms, setSelectedRooms] = useState(DEFAULT_ROOMS);
  const [roomsConfig, setRoomsConfig] = useState(DEFAULT_ROOMS_CONFIG);
  const [additionalAdults, setAdditionalAdults] = useState(0);
  const [nights, setNights] = useState(1);
  const [mealPlan, setMealPlan] = useState("BB");
  const [extraOption, setExtraOption] = useState("Normal");
  const [discountType, setDiscountType] = useState("none");
  const [discountVal, setDiscountVal] = useState(0);
  const [notes, setNotes] = useState("");
  const [manualPriceOverride, setManualPriceOverride] = useState(null);
  const [customQuoteDraft, setCustomQuoteDraft] = useState(null);
  const [copied, setCopied] = useState(false);

  const activeConfig = useMemo(
    () => syncAdminRoomsConfig(selectedRooms, roomsConfig),
    [selectedRooms, roomsConfig]
  );

  const additionalAdultsCalc = useMemo(
    () =>
      calculateAdditionalAdultsNightlyPrice({
        additionalAdults,
        mealPlan,
        extraOption,
        pricingSettings,
      }),
    [additionalAdults, mealPlan, extraOption, pricingSettings]
  );

  const baseNightlyTotal = useMemo(() => {
    const roomsTotal = activeConfig.reduce((sum, rm) => {
      const rType = rm.type || getCabanaType(rm.cabanaId);
      const { roomTotal } = calculateRoomNightlyPrice({
        roomType: rType,
        adults: Math.max(1, Number(rm.adults) || 2),
        kids611: Math.max(0, Number(rm.children6to11) || 0),
        mealPlan,
        extraOption,
        pricingSettings,
        ignoreRoomMinimum: true,
      });
      return sum + roomTotal;
    }, 0);
    return roomsTotal + additionalAdultsCalc.totalPerNight;
  }, [activeConfig, additionalAdultsCalc.totalPerNight, mealPlan, extraOption, pricingSettings]);

  const safeNights = Math.max(1, Number(nights) || 1);

  const calculatedPrice = useMemo(() => {
    const pct = discountType !== "none" ? Number(discountVal) || 0 : 0;
    return Math.max(0, Math.round(baseNightlyTotal * safeNights * (1 - pct / 100)));
  }, [baseNightlyTotal, safeNights, discountType, discountVal]);

  const displayPrice = manualPriceOverride !== null ? manualPriceOverride : calculatedPrice;

  const autoQuoteText = useMemo(
    () =>
      buildRateCalculationQuoteText({
        roomsConfig: activeConfig,
        additionalAdults,
        nights: safeNights,
        mealPlan,
        extraOption,
        totalPrice: displayPrice,
        discountType,
        discountVal,
        notes,
        pricingSettings,
      }),
    [activeConfig, additionalAdults, safeNights, mealPlan, extraOption, displayPrice, discountType, discountVal, notes, pricingSettings]
  );

  const quoteText = customQuoteDraft !== null ? customQuoteDraft : autoQuoteText;

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!isOpen) return null;

  const totalAdults = activeConfig.reduce((s, r) => s + (Number(r.adults) || 0), 0);
  const totalKids611 = activeConfig.reduce((s, r) => s + (Number(r.children6to11) || 0), 0);
  const totalKids05 = activeConfig.reduce((s, r) => s + (Number(r.childrenUnder5) || 0), 0);
  const totalGuests = totalAdults + additionalAdults + totalKids611 + totalKids05;

  const resetAll = () => {
    setSelectedRooms(DEFAULT_ROOMS);
    setRoomsConfig(DEFAULT_ROOMS_CONFIG);
    setAdditionalAdults(0);
    setNights(1);
    setMealPlan("BB");
    setExtraOption("Normal");
    setDiscountType("none");
    setDiscountVal(0);
    setNotes("");
    setManualPriceOverride(null);
    setCustomQuoteDraft(null);
    setCopied(false);
  };

  const updateRoomField = (idx, field, nextVal) => {
    const updated = activeConfig.map((r, i) =>
      i === idx ? { ...r, [field]: Math.max(field === "adults" ? 1 : 0, nextVal) } : { ...r }
    );
    if (!checkAdminRoomOccupancy(updated[idx]).valid) return;
    setRoomsConfig(updated);
    setManualPriceOverride(null);
    setCustomQuoteDraft(null);
  };

  const handleCopy = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(quoteText);
      }
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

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
          onClick={onClose}
          aria-label={t("admin.closeBtn", "Close")}
          style={{
            position: "absolute",
            top: "16px",
            right: "16px",
            background: "transparent",
            border: "none",
            color: "rgba(255,255,255,0.55)",
            cursor: "pointer",
          }}
        >
          <X size={20} />
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "1rem" }}>
          <div
            style={{
              background: "rgba(226, 185, 112, 0.16)",
              border: "1px solid rgba(226, 185, 112, 0.45)",
              borderRadius: "10px",
              padding: "8px",
              display: "flex",
            }}
          >
            <Calculator size={20} color="var(--color-gold)" />
          </div>
          <div>
            <h3 style={{ fontSize: "1.25rem", color: "#fff", margin: "0 0 2px 0" }}>
              {t("admin.calcRatesBtn", "Calculations / Rates")}
            </h3>
            <p style={{ color: "var(--color-text-muted)", fontSize: "0.8rem", margin: 0 }}>
              {t("admin.rateCalcSubFull", "Calculate cabana rates, apply discounts, and copy an itemized cost breakdown for guests.")}
            </p>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {/* Select Cabana(s) to Allocate */}
          <div>
            <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "6px" }}>
              {t("admin.selectCabanasAllocate", "Select Cabana(s) to Allocate *")}
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px" }}>
              {ALL_CABANA_IDS.map((id) => {
                const active = selectedRooms.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSelectedRooms((prev) => {
                        const nextRooms = prev.includes(id)
                          ? prev.length > 1
                            ? prev.filter((x) => x !== id)
                            : prev
                          : [...prev, id].sort((a, b) => a - b);
                        setRoomsConfig(syncAdminRoomsConfig(nextRooms, activeConfig));
                        return nextRooms;
                      });
                      setManualPriceOverride(null);
                      setCustomQuoteDraft(null);
                    }}
                    style={{
                      padding: "8px",
                      borderRadius: "8px",
                      fontSize: "0.75rem",
                      cursor: "pointer",
                      border: active
                        ? "1.5px solid var(--color-gold)"
                        : "1px solid var(--border-glass)",
                      background: active
                        ? "rgba(226, 185, 112, 0.22)"
                        : "rgba(255,255,255,0.03)",
                      color: active ? "#fff" : "var(--color-text-muted)",
                      fontWeight: active ? 600 : 400,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center",
                    }}
                  >
                    <span>{CABANA_NAMES[id]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Guests & Children per Cabana */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
              <label style={{ fontSize: "0.78rem", color: "var(--color-gold)", fontWeight: 700 }}>
                {t("admin.guestsChildrenPerCabana", "Guests & Children per Cabana *")}
              </label>
              <span
                style={{
                  fontSize: "0.72rem",
                  color: "#fff",
                  background: "rgba(226, 185, 112, 0.14)",
                  border: "1px solid var(--border-gold)",
                  borderRadius: "999px",
                  padding: "2px 8px",
                  fontWeight: 600,
                }}
              >
                {t("admin.totalLabel", "Total:")} {totalGuests} ({totalAdults}A{additionalAdults > 0 ? ` + ${additionalAdults} Extra A` : ""}{totalKids611 > 0 ? `, ${totalKids611}C 6–11` : ""}{totalKids05 > 0 ? `, ${totalKids05}I 0–5` : ""})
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
                        <button type="button" disabled={(rm.adults || 1) <= 1} onClick={() => updateRoomField(rIdx, "adults", (rm.adults || 1) - 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(255,255,255,0.06)", color: "#fff", cursor: (rm.adults || 1) <= 1 ? "not-allowed" : "pointer", opacity: (rm.adults || 1) <= 1 ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Minus size={13} /></button>
                        <strong style={{ fontSize: "0.92rem", color: "#fff" }}>{rm.adults || 1}</strong>
                        <button type="button" disabled={!canAddAdult} onClick={() => updateRoomField(rIdx, "adults", (rm.adults || 1) + 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(226, 185, 112, 0.16)", color: "var(--color-gold)", cursor: !canAddAdult ? "not-allowed" : "pointer", opacity: !canAddAdult ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={13} /></button>
                      </div>
                    </div>
                    {/* Kids (6–11) */}
                    <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "6px 7px", opacity: !canAddKid611 && (rm.children6to11 || 0) === 0 ? 0.38 : 1, transition: "opacity 0.15s ease" }}>
                      <div style={{ fontSize: "0.7rem", fontWeight: 600, color: "#fff", marginBottom: "4px" }}>{t("admin.kids6to11", "Kids (6–11)")}</div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <button type="button" disabled={(rm.children6to11 || 0) <= 0} onClick={() => updateRoomField(rIdx, "children6to11", (rm.children6to11 || 0) - 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(255,255,255,0.06)", color: "#fff", cursor: (rm.children6to11 || 0) <= 0 ? "not-allowed" : "pointer", opacity: (rm.children6to11 || 0) <= 0 ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Minus size={13} /></button>
                        <strong style={{ fontSize: "0.92rem", color: "#fff" }}>{rm.children6to11 || 0}</strong>
                        <button type="button" disabled={!canAddKid611} onClick={() => updateRoomField(rIdx, "children6to11", (rm.children6to11 || 0) + 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(226, 185, 112, 0.16)", color: "var(--color-gold)", cursor: !canAddKid611 ? "not-allowed" : "pointer", opacity: !canAddKid611 ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={13} /></button>
                      </div>
                    </div>
                    {/* Kids (0–5) */}
                    <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "6px 7px", opacity: !canAddKid05 && (rm.childrenUnder5 || 0) === 0 ? 0.38 : 1, transition: "opacity 0.15s ease" }}>
                      <div style={{ fontSize: "0.7rem", fontWeight: 600, color: "#4ade80", marginBottom: "4px" }}>{t("admin.kids0to5", "Kids (0–5)")}</div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <button type="button" disabled={(rm.childrenUnder5 || 0) <= 0} onClick={() => updateRoomField(rIdx, "childrenUnder5", (rm.childrenUnder5 || 0) - 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(255,255,255,0.06)", color: "#fff", cursor: (rm.childrenUnder5 || 0) <= 0 ? "not-allowed" : "pointer", opacity: (rm.childrenUnder5 || 0) <= 0 ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Minus size={13} /></button>
                        <strong style={{ fontSize: "0.92rem", color: "#fff" }}>{rm.childrenUnder5 || 0}</strong>
                        <button type="button" disabled={!canAddKid05} onClick={() => updateRoomField(rIdx, "childrenUnder5", (rm.childrenUnder5 || 0) + 1)} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-glass)", background: "rgba(74, 222, 128, 0.16)", color: "#4ade80", cursor: !canAddKid05 ? "not-allowed" : "pointer", opacity: !canAddKid05 ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={13} /></button>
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
                      {mealPlan}: Rs. {additionalAdultsCalc.mealRatePerAdult.toLocaleString()} / adult / night
                      {additionalAdultsCalc.bbqRatePerAdult > 0
                        ? ` + Rs. ${additionalAdultsCalc.bbqRatePerAdult.toLocaleString()} BBQ`
                        : ""}
                      {additionalAdults > 0
                        ? ` · +Rs. ${(additionalAdultsCalc.totalPerNight * safeNights).toLocaleString()} total`
                        : ""}
                    </>
                  ) : (
                    <>
                      {t("admin.additionalAdultsRoHint", "Meals only · No meal charge on RO")}
                      {additionalAdultsCalc.bbqRatePerAdult > 0
                        ? ` (+Rs. ${additionalAdultsCalc.bbqRatePerAdult.toLocaleString()} BBQ / adult)`
                        : ""}
                    </>
                  )}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
                <button
                  type="button"
                  aria-label={t("admin.decreaseAdditionalAdults", "Decrease additional adults")}
                  disabled={additionalAdults <= 0}
                  onClick={() => {
                    setAdditionalAdults((c) => Math.max(0, c - 1));
                    setManualPriceOverride(null);
                    setCustomQuoteDraft(null);
                  }}
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "6px",
                    border: "1px solid var(--border-glass)",
                    background: "rgba(255,255,255,0.06)",
                    color: "#fff",
                    cursor: additionalAdults <= 0 ? "not-allowed" : "pointer",
                    opacity: additionalAdults <= 0 ? 0.3 : 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Minus size={13} />
                </button>
                <strong style={{ fontSize: "0.95rem", color: "#fff", minWidth: "20px", textAlign: "center" }}>
                  {additionalAdults}
                </strong>
                <button
                  type="button"
                  aria-label={t("admin.increaseAdditionalAdults", "Increase additional adults")}
                  disabled={additionalAdults >= 30}
                  onClick={() => {
                    setAdditionalAdults((c) => Math.min(30, c + 1));
                    setManualPriceOverride(null);
                    setCustomQuoteDraft(null);
                  }}
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "6px",
                    border: "1px solid var(--border-glass)",
                    background: "rgba(226, 185, 112, 0.16)",
                    color: "var(--color-gold)",
                    cursor: additionalAdults >= 30 ? "not-allowed" : "pointer",
                    opacity: additionalAdults >= 30 ? 0.3 : 1,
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

          {/* Meal Plan, Culinary Add-on, Total Price */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                {t("admin.mealPlanLabel", "Meal Plan")}
              </label>
              <select
                value={mealPlan}
                onChange={(e) => {
                  setMealPlan(e.target.value);
                  setManualPriceOverride(null);
                  setCustomQuoteDraft(null);
                }}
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
                value={extraOption}
                onChange={(e) => {
                  setExtraOption(e.target.value);
                  setManualPriceOverride(null);
                  setCustomQuoteDraft(null);
                }}
                style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.65rem 0.8rem", color: "#fff", fontSize: "0.88rem" }}
              >
                <option value="Normal">{t("admin.optStandardTrad", "Standard Traditional")}</option>
                <option value="BBQ">{t("admin.optBbqNight", "Riverside Charcoal BBQ Night")}</option>
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                {t("admin.numNightsLabel", "Number of Nights")}
              </label>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  background: "#0c1d15",
                  border: "1px solid var(--border-glass)",
                  borderRadius: "8px",
                  padding: "0.38rem 0.6rem",
                }}
              >
                <button
                  type="button"
                  aria-label="Decrease number of nights"
                  disabled={safeNights <= 1}
                  onClick={() => {
                    setNights(Math.max(1, safeNights - 1));
                    setManualPriceOverride(null);
                    setCustomQuoteDraft(null);
                  }}
                  style={{
                    width: "30px",
                    height: "30px",
                    borderRadius: "6px",
                    border: "1px solid var(--border-glass)",
                    background: "rgba(255,255,255,0.06)",
                    color: "#fff",
                    cursor: safeNights <= 1 ? "not-allowed" : "pointer",
                    opacity: safeNights <= 1 ? 0.3 : 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Minus size={14} />
                </button>
                <strong style={{ fontSize: "0.95rem", color: "#fff" }}>
                  {safeNights} {t("admin.nightsUnit", "Night(s)")}
                </strong>
                <button
                  type="button"
                  aria-label="Increase number of nights"
                  onClick={() => {
                    setNights(Math.min(30, safeNights + 1));
                    setManualPriceOverride(null);
                    setCustomQuoteDraft(null);
                  }}
                  style={{
                    width: "30px",
                    height: "30px",
                    borderRadius: "6px",
                    border: "1px solid var(--border-glass)",
                    background: "rgba(226, 185, 112, 0.16)",
                    color: "var(--color-gold)",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                {t("admin.totalPriceLkr", "Total Price (LKR)")}
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={displayPrice}
                onChange={(e) => {
                  setManualPriceOverride(Math.max(0, Number(e.target.value) || 0));
                  setCustomQuoteDraft(null);
                }}
                style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.65rem 0.8rem", color: "var(--color-gold)", fontWeight: 700, fontSize: "0.95rem" }}
              />
            </div>
          </div>

          {/* Friends & Family Discount */}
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
              <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
                {[
                  { label: t("admin.discNone", "None"), type: "none", pct: 0 },
                  { label: t("admin.disc10Off", "10% Off"), type: "friends", pct: 10 },
                  { label: t("admin.disc15Friends", "15% Friends"), type: "friends", pct: 15 },
                  { label: t("admin.disc20Friends", "20% Friends"), type: "friends", pct: 20 },
                  { label: t("admin.discCustom", "Custom"), type: "custom", pct: discountVal || 25 },
                ].map((btn) => {
                  const isActive =
                    btn.type === "none"
                      ? discountType === "none"
                      : discountType === btn.type && (btn.type === "custom" || discountVal === btn.pct);
                  return (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={() => {
                        setDiscountType(btn.type);
                        setDiscountVal(btn.pct);
                        setManualPriceOverride(null);
                        setCustomQuoteDraft(null);
                      }}
                      style={{
                        padding: "4px 8px",
                        borderRadius: "6px",
                        fontSize: "0.72rem",
                        fontWeight: isActive ? 600 : 400,
                        cursor: "pointer",
                        border: isActive ? "1px solid var(--color-gold)" : "1px solid rgba(255, 255, 255, 0.12)",
                        background: isActive ? "rgba(226, 185, 112, 0.25)" : "rgba(255, 255, 255, 0.04)",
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

            {discountType === "custom" && (
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "2px" }}>
                <span style={{ fontSize: "0.76rem", color: "var(--color-text-muted)" }}>
                  {t("admin.customDiscountPct", "Custom Discount (%):")}
                </span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={discountVal}
                  onChange={(e) => {
                    setDiscountVal(clampDiscountPercentage(e.target.value));
                    setManualPriceOverride(null);
                    setCustomQuoteDraft(null);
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
                  ✓ {t("admin.adjustedTo", "Adjusted to")} Rs. {Number(displayPrice || 0).toLocaleString()} LKR
                </span>
              </div>
            )}

            {discountType !== "none" && discountVal > 0 && discountType !== "custom" && (
              <div style={{ fontSize: "0.74rem", color: "#86efac" }}>
                ✓ {discountVal}% {t("admin.discountAppliedMsg", "discount applied to total price.")}
              </div>
            )}
          </div>

          {/* Notes / Special Requests */}
          <div>
            <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
              {t("admin.notesSpecialReq", "Notes / Special Requests")}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setCustomQuoteDraft(null);
              }}
              placeholder={t("admin.notesPlaceholder", "Advance paid, dietary preferences, arrival time...")}
              style={{ width: "100%", background: "#0c1d15", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "0.65rem 0.8rem", color: "#fff", fontSize: "0.88rem" }}
            />
          </div>

          {/* Copyable Guest Cost Breakdown */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
              <label style={{ fontSize: "0.78rem", color: "var(--color-gold)", fontWeight: 700 }}>
                {t("admin.costBreakdownEditable", "Cost Breakdown & Guest Quote (Editable before copying)")}
              </label>
              {customQuoteDraft !== null && (
                <button
                  type="button"
                  onClick={() => setCustomQuoteDraft(null)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--color-gold)",
                    fontSize: "0.74rem",
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  {t("admin.resetAutoQuote", "Reset to Auto-Calculated Quote")}
                </button>
              )}
            </div>
            <textarea
              rows={9}
              value={quoteText}
              onChange={(e) => setCustomQuoteDraft(e.target.value)}
              style={{
                width: "100%",
                background: "#07140e",
                border: "1px solid rgba(226, 185, 112, 0.28)",
                borderRadius: "10px",
                padding: "10px 12px",
                color: "#e2e8f0",
                fontSize: "0.8rem",
                lineHeight: 1.5,
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                resize: "vertical",
              }}
            />
          </div>

          {/* Actions */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={resetAll}
              className="btn-outline"
              style={{ padding: "0.6rem 1rem", fontSize: "0.82rem", display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <RotateCcw size={14} />
              <span>{t("admin.resetBtn", "Reset")}</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="btn-gold"
              style={{ padding: "0.65rem 1.25rem", fontSize: "0.84rem", display: "inline-flex", alignItems: "center", gap: "7px" }}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? t("admin.copiedToClipboard", "Copied to Clipboard!") : t("admin.copyBreakdownGuest", "Copy Breakdown for Guest")}</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
