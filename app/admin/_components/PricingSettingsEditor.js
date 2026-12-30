"use client";

import { RotateCcw } from "lucide-react";
import {
  DEFAULT_PRICING_MATRIX,
  MEAL_PLANS,
  OCCUPANCY_KEYS,
  resolvePricingMatrix,
} from "../../utils/pricing";
import { useLanguage } from "../../context/LanguageContext";

const OCC_LABEL_KEYS = {
  "2": ["admin.occ2", "2 Adults (Double)"],
  "3": ["admin.occ3", "3 Adults (Triple)"],
  "4": ["admin.occ4", "4 Adults (Quad)"],
  "5": ["admin.occ5", "5 Adults (Family 5)"],
  "6": ["admin.occ6", "6 Adults (Family 6)"],
};

const TIER_LABELS = [
  { key: "Triple", label: "Cascade Hideaway (Cabanas 1–4)" },
  { key: "Quadruple", label: "Riverstone Retreat (Cabana 5)" },
  { key: "Family", label: "River Nest (Cabana 6)" },
];

const SUPPLEMENT_FIELDS = [
  { key: "childRoSupplement", labelKey: "admin.childRoSupp", fallback: "Child (6–11) RO / Night" },
  { key: "adultMealPerMeal", labelKey: "admin.adultExtraMeal", fallback: "Adult Extra Meal" },
  { key: "childMealPerMeal", labelKey: "admin.childPerMeal", fallback: "Child (6–11) Per Meal" },
];

const BBQ_HB_FB_FIELDS = [
  { key: "bbqAdultAddonHbFb", labelKey: "admin.adultBbqHbFb", fallback: "Adult BBQ Add-On (HB & FB)" },
  { key: "bbqChildAddonHbFb", labelKey: "admin.childBbqHbFb", fallback: "Child (6–11) BBQ Add-On (HB & FB)" },
];

const BBQ_BB_FIELDS = [
  { key: "bbqAdultAddon", labelKey: "admin.adultBbqBbRo", fallback: "Adult BBQ Add-On (BB & RO)" },
  { key: "bbqChildAddon", labelKey: "admin.childBbqBbRo", fallback: "Child (6–11) BBQ Add-On (BB & RO)" },
];

export default function PricingSettingsEditor({ pricing, isFullAdmin = false, onChangePricing }) {
  const { t } = useLanguage();
  const resolved = resolvePricingMatrix(pricing);

  const updatePackageCell = (occ, plan, rawVal) => {
    const val = rawVal === "" ? 0 : Math.max(0, Number(rawVal) || 0);
    const nextPackages = {
      ...resolved.packages,
      [occ]: {
        ...resolved.packages[occ],
        [plan]: val,
      },
    };
    const nextMinRoomRO = { ...resolved.minRoomRO };
    if (plan === "RO" && occ === "2") nextMinRoomRO.Triple = val;
    if (plan === "RO" && occ === "3") nextMinRoomRO.Quadruple = val;
    if (plan === "RO" && occ === "4") nextMinRoomRO.Family = val;

    onChangePricing({
      ...pricing,
      ...resolved,
      packages: nextPackages,
      minRoomRO: nextMinRoomRO,
      minRoomOnlyPrice: nextMinRoomRO.Triple,
      cabanaBaseRates: {
        "1": nextMinRoomRO.Triple,
        "2": nextMinRoomRO.Triple,
        "3": nextMinRoomRO.Triple,
        "4": nextMinRoomRO.Triple,
        "5": nextMinRoomRO.Quadruple,
        "6": nextMinRoomRO.Family,
      },
    });
  };

  const updateMinRoomRO = (tierKey, rawVal) => {
    const val = rawVal === "" ? 0 : Math.max(0, Number(rawVal) || 0);
    const nextMinRoomRO = { ...resolved.minRoomRO, [tierKey]: val };
    onChangePricing({
      ...pricing,
      ...resolved,
      minRoomRO: nextMinRoomRO,
      minRoomOnlyPrice: nextMinRoomRO.Triple,
      cabanaBaseRates: {
        "1": nextMinRoomRO.Triple,
        "2": nextMinRoomRO.Triple,
        "3": nextMinRoomRO.Triple,
        "4": nextMinRoomRO.Triple,
        "5": nextMinRoomRO.Quadruple,
        "6": nextMinRoomRO.Family,
      },
    });
  };

  const updateSupplement = (fieldKey, rawVal) => {
    const val = rawVal === "" ? 0 : Math.max(0, Number(rawVal) || 0);
    onChangePricing({
      ...pricing,
      ...resolved,
      [fieldKey]: val,
    });
  };

  const handleResetDefaults = () => {
    onChangePricing({
      ...pricing,
      ...DEFAULT_PRICING_MATRIX,
      minRoomOnlyPrice: DEFAULT_PRICING_MATRIX.minRoomRO.Triple,
      cabanaBaseRates: {
        "1": DEFAULT_PRICING_MATRIX.minRoomRO.Triple,
        "2": DEFAULT_PRICING_MATRIX.minRoomRO.Triple,
        "3": DEFAULT_PRICING_MATRIX.minRoomRO.Triple,
        "4": DEFAULT_PRICING_MATRIX.minRoomRO.Triple,
        "5": DEFAULT_PRICING_MATRIX.minRoomRO.Quadruple,
        "6": DEFAULT_PRICING_MATRIX.minRoomRO.Family,
      },
    });
  };

  return (
    <div
      style={{
        background: "rgba(0,0,0,0.32)",
        borderRadius: "14px",
        padding: "16px",
        border: "1px solid rgba(216, 174, 99, 0.28)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: "14px",
        }}
      >
        <div>
          <strong style={{ color: "var(--color-gold)", fontSize: "0.95rem", display: "block" }}>
            💰 {t("admin.pricingEditorTitle", "Cabana Rates & Meal Plan Pricing (LKR / Night)")}
          </strong>
          <span style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
            {t("admin.pricingEditorSub", "Updates rates everywhere automatically: homepage cabana cards, public booking calculator, server pricing, and walk-in bookings.")}
          </span>
        </div>
        {isFullAdmin && (
          <button
            type="button"
            onClick={handleResetDefaults}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 12px",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.14)",
              background: "rgba(255,255,255,0.05)",
              color: "#cbd5e1",
              fontSize: "0.76rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={13} /> {t("admin.resetDefaults", "Reset Defaults")}
          </button>
        )}
      </div>

      {/* Occupancy x Meal Plan Matrix */}
      <div style={{ overflowX: "auto", marginBottom: "16px" }}>
        <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: "6px", minWidth: "560px" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", fontSize: "0.74rem", color: "var(--color-text-muted)", padding: "4px 6px" }}>
                {t("admin.occupancyCol", "Occupancy")}
              </th>
              {MEAL_PLANS.map((plan) => (
                <th
                  key={plan}
                  style={{ textAlign: "left", fontSize: "0.74rem", color: "var(--color-gold)", padding: "4px 6px" }}
                >
                  {plan} (LKR)
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {OCCUPANCY_KEYS.map((occ) => {
              const occLabel = t(OCC_LABEL_KEYS[occ][0], OCC_LABEL_KEYS[occ][1]);
              return (
                <tr key={occ}>
                  <td style={{ fontSize: "0.8rem", fontWeight: 600, color: "#fff", padding: "4px 6px", whiteSpace: "nowrap" }}>
                    {occLabel}
                  </td>
                  {MEAL_PLANS.map((plan) => (
                    <td key={plan} style={{ padding: "2px 4px" }}>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        disabled={!isFullAdmin}
                        aria-label={`${occLabel} ${plan} rate`}
                        value={resolved.packages[occ][plan]}
                        onChange={(e) => updatePackageCell(occ, plan, e.target.value)}
                        className="admin-input"
                        style={{ width: "100%", minWidth: "96px", padding: "0.45rem 0.6rem", fontSize: "0.82rem" }}
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Minimum Cabana RO Floors */}
      <div style={{ marginBottom: "14px" }}>
        <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--color-gold)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "8px" }}>
          {t("admin.minRoFloorTitle", "Minimum Cabana Only (RO) Floor by Tier")}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "10px" }}>
          {TIER_LABELS.map((tier) => (
            <label key={tier.key} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{tier.label}</span>
              <input
                type="number"
                min={0}
                step={500}
                disabled={!isFullAdmin}
                value={resolved.minRoomRO[tier.key]}
                onChange={(e) => updateMinRoomRO(tier.key, e.target.value)}
                className="admin-input"
                style={{ width: "100%", padding: "0.45rem 0.65rem", fontSize: "0.82rem" }}
              />
            </label>
          ))}
        </div>
      </div>

      {/* Child & Extra Meal Supplements */}
      <div style={{ marginBottom: "18px" }}>
        <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--color-gold)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "8px" }}>
          {t("admin.supplementsTitle", "Child & Extra Meal Supplements (LKR)")}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))", gap: "10px" }}>
          {SUPPLEMENT_FIELDS.map((field) => (
            <label key={field.key} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{t(field.labelKey, field.fallback)}</span>
              <input
                type="number"
                min={0}
                step={250}
                disabled={!isFullAdmin}
                value={resolved[field.key]}
                onChange={(e) => updateSupplement(field.key, e.target.value)}
                className="admin-input"
                style={{ width: "100%", padding: "0.45rem 0.65rem", fontSize: "0.82rem" }}
              />
            </label>
          ))}
        </div>
      </div>

      {/* Separate BBQ Pricing Sections: HB & FB vs BB & RO */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "12px" }}>
        {/* HB & FB BBQ Prices */}
        <div
          style={{
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(216, 174, 99, 0.22)",
            borderRadius: "10px",
            padding: "12px",
          }}
        >
          <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--color-gold)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "2px" }}>
            {t("admin.bbqHbFbTitle", "BBQ Prices — HB & FB (LKR)")}
          </div>
          <div style={{ fontSize: "0.72rem", color: "var(--color-text-muted)", marginBottom: "10px" }}>
            {t("admin.bbqHbFbSub", "Dinner already included (Default: Rs. 2,000 / adult · Rs. 1,000 / child)")}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px" }}>
            {BBQ_HB_FB_FIELDS.map((field) => (
              <label key={field.key} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{t(field.labelKey, field.fallback)}</span>
                <input
                  type="number"
                  min={0}
                  step={250}
                  disabled={!isFullAdmin}
                  value={resolved[field.key]}
                  onChange={(e) => updateSupplement(field.key, e.target.value)}
                  className="admin-input"
                  style={{ width: "100%", padding: "0.45rem 0.65rem", fontSize: "0.82rem" }}
                />
              </label>
            ))}
          </div>
        </div>

        {/* BB & RO BBQ Prices */}
        <div
          style={{
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(216, 174, 99, 0.22)",
            borderRadius: "10px",
            padding: "12px",
          }}
        >
          <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--color-gold)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "2px" }}>
            {t("admin.bbqBbRoTitle", "BBQ Prices — BB & RO (LKR)")}
          </div>
          <div style={{ fontSize: "0.72rem", color: "var(--color-text-muted)", marginBottom: "10px" }}>
            {t("admin.bbqBbRoSub", "No dinner in base plan (Default: Rs. 4,000 / adult · Rs. 2,000 / child)")}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px" }}>
            {BBQ_BB_FIELDS.map((field) => (
              <label key={field.key} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{t(field.labelKey, field.fallback)}</span>
                <input
                  type="number"
                  min={0}
                  step={250}
                  disabled={!isFullAdmin}
                  value={resolved[field.key]}
                  onChange={(e) => updateSupplement(field.key, e.target.value)}
                  className="admin-input"
                  style={{ width: "100%", padding: "0.45rem 0.65rem", fontSize: "0.82rem" }}
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
