"use client";

import { useMemo, useState } from "react";
import {
  Calculator,
  Check,
  ChefHat,
  Clock,
  Copy,
  Gift,
  MessageCircle,
  Printer,
  ShoppingBag,
  Sparkles,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import {
  CATERING_ADDONS,
  CATERING_PACKAGES,
  EVENT_TYPES,
  GRAB_N_GO_MENU,
  GRAB_N_GO_SHIFTS,
  URBAN_EATS_OUTLETS,
  URBAN_LIFE_ADDONS,
  buildKitchenPortionChecklist,
} from "../_lib/urbanEatsCatalog";

function formatLkr(amount) {
  return `LKR ${Math.round(Number(amount) || 0).toLocaleString("en-US")}`;
}

function toWaDigits(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "94742841842";
  if (digits.startsWith("0")) return `94${digits.slice(1)}`;
  return digits;
}

export default function UrbanEatsPanel() {
  const [section, setSection] = useState("quote"); // "quote" | "gng" | "outlets"

  // Catering Quote state
  const [eventTypeId, setEventTypeId] = useState("wedding");
  const [packageId, setPackageId] = useState("lunch_dinner_buffet");
  const [guestCount, setGuestCount] = useState(75);
  const [eventDate, setEventDate] = useState("");
  const [venue, setVenue] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [staffCount, setStaffCount] = useState(3);
  const [includeTableware, setIncludeTableware] = useState(true);
  const [includeDelivery, setIncludeDelivery] = useState(true);
  const [includeUrgent, setIncludeUrgent] = useState(false);
  const [selectedUlAddons, setSelectedUlAddons] = useState({});
  const [copiedQuote, setCopiedQuote] = useState(false);

  // Grab N Go menu & pickup state
  const [shiftFilter, setShiftFilter] = useState("all"); // "all" | "lunch" | "dinner"
  const [stockMap, setStockMap] = useState(() => {
    const map = {};
    GRAB_N_GO_MENU.forEach((i) => {
      map[i.id] = i.inStock;
    });
    URBAN_LIFE_ADDONS.forEach((i) => {
      map[i.id] = i.inStock;
    });
    return map;
  });
  const [pickupOrderNo, setPickupOrderNo] = useState("GNG-104");
  const [pickupPhone, setPickupPhone] = useState("");
  const [pickupCustomer, setPickupCustomer] = useState("");
  const [pickupCopied, setPickupCopied] = useState(false);

  const eventType = EVENT_TYPES.find((e) => e.id === eventTypeId) || EVENT_TYPES[0];
  const pkg = CATERING_PACKAGES.find((p) => p.id === packageId) || CATERING_PACKAGES[4];

  const quote = useMemo(() => {
    const pax = Math.max(1, Number(guestCount) || 1);
    const pkgTotal = pax * pkg.perHeadLkr;
    const staffTotal = Math.max(0, Number(staffCount) || 0) * 3500;
    const tablewareTotal = includeTableware ? pax * 350 : 0;
    const deliveryTotal = includeDelivery ? 6500 : 0;
    const urgentTotal = includeUrgent ? 5000 : 0;
    const ulTotal = URBAN_LIFE_ADDONS.reduce(
      (sum, item) => sum + (selectedUlAddons[item.id] ? item.priceLkr : 0),
      0
    );
    const grandTotal = pkgTotal + staffTotal + tablewareTotal + deliveryTotal + urgentTotal + ulTotal;
    const depositPct = eventType.defaultDepositPct;
    const depositDue = Math.round((grandTotal * depositPct) / 100);
    const balanceDue = grandTotal - depositDue;

    return {
      pax,
      pkgTotal,
      staffTotal,
      tablewareTotal,
      deliveryTotal,
      urgentTotal,
      ulTotal,
      grandTotal,
      depositPct,
      depositDue,
      balanceDue,
    };
  }, [guestCount, pkg, staffCount, includeTableware, includeDelivery, includeUrgent, selectedUlAddons, eventType]);

  const portionSheet = useMemo(
    () => buildKitchenPortionChecklist({ guestCount: quote.pax, packageId }),
    [quote.pax, packageId]
  );

  const quoteMessage = useMemo(() => {
    const chosenGifts = URBAN_LIFE_ADDONS.filter((i) => selectedUlAddons[i.id]).map(
      (i) => `  • ${i.name} — ${formatLkr(i.priceLkr)}`
    );
    return [
      `🍽️ *URBAN EATS (PVT) LTD — CATERING QUOTE*`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `Hello *${customerName || "Valued Client"}*,`,
      `Thank you for contacting Urban Eats! Here is your estimated quote:`,
      ``,
      `• *Event Type:* ${eventType.label}`,
      eventDate ? `• *Date:* ${eventDate}` : null,
      venue ? `• *Venue:* ${venue}` : null,
      `• *Package:* ${pkg.name} (${formatLkr(pkg.perHeadLkr)}/head × ${quote.pax} guests)`,
      `• *Package Total:* ${formatLkr(quote.pkgTotal)}`,
      quote.staffTotal > 0 ? `• *Service Staff (${staffCount}):* ${formatLkr(quote.staffTotal)}` : null,
      quote.tablewareTotal > 0 ? `• *Tableware & Setting:* ${formatLkr(quote.tablewareTotal)}` : null,
      quote.deliveryTotal > 0 ? `• *Greater Colombo Delivery & Setup:* ${formatLkr(quote.deliveryTotal)}` : null,
      quote.urgentTotal > 0 ? `• *Short-Notice / Urgent Prep:* ${formatLkr(quote.urgentTotal)}` : null,
      chosenGifts.length ? `• *Urban Life Add-ons:*\n${chosenGifts.join("\n")}` : null,
      ``,
      `*Total Estimate:* ${formatLkr(quote.grandTotal)}`,
      quote.depositPct > 0
        ? `*Advance Deposit (${quote.depositPct}%):* ${formatLkr(quote.depositDue)}\n*Balance Due:* ${formatLkr(quote.balanceDue)}`
        : `*Payment:* Full settlement upon event confirmation / completion`,
      ``,
      `📍 No: 63, 4th Lane, Epitamulla Rd, Pita Kotte`,
      `📞 +94 74 284 1842 / +94 11 785 1851`,
    ]
      .filter((line) => line !== null)
      .join("\n");
  }, [customerName, eventType, eventDate, venue, pkg, quote, staffCount, selectedUlAddons]);

  const pickupMessage = useMemo(
    () =>
      `🛍️ *Grab N Go by Urban Eats — Order Ready!*\n` +
      `Hi *${pickupCustomer || "there"}*, your order *#${pickupOrderNo || "GNG"}* is freshly prepared and ready for pickup at:\n` +
      `📍 No: 518 Kotte Road, Pitakotte\n` +
      `📞 +94 74 184 1842\n\n` +
      `Thank you for ordering with Urban Eats!`,
    [pickupCustomer, pickupOrderNo]
  );

  const filteredMenu = useMemo(
    () => GRAB_N_GO_MENU.filter((item) => shiftFilter === "all" || item.shift === shiftFilter),
    [shiftFilter]
  );

  const toggleStock = (id) => {
    setStockMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = async (text, setter) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 1800);
    } catch {
      // clipboard fallback ignored
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {/* Top Sub-Navigation */}
      <div
        className="glass-panel"
        style={{
          padding: "0.75rem",
          borderRadius: "16px",
          border: "1px solid var(--border-glass)",
          display: "flex",
          flexWrap: "wrap",
          gap: "0.5rem",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          {[
            { id: "quote", label: "Catering Quote & Run Sheet", icon: Calculator },
            { id: "gng", label: "Grab N Go Menu & Pickup", icon: ShoppingBag },
            { id: "outlets", label: "Outlets & Sister Brands", icon: UtensilsCrossed },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "0.6rem 1rem",
                  borderRadius: "10px",
                  border: active ? "1px solid var(--border-gold)" : "1px solid var(--border-glass)",
                  background: active ? "rgba(226, 185, 112, 0.16)" : "rgba(255,255,255,0.03)",
                  color: active ? "var(--color-gold)" : "var(--color-text-muted)",
                  fontWeight: 600,
                  fontSize: "0.86rem",
                  cursor: "pointer",
                }}
              >
                <Icon size={16} />
                {tab.label}
              </button>
            );
          })}
        </div>
        <span style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", paddingRight: "0.4rem" }}>
          Currency: <strong style={{ color: "var(--color-gold)" }}>LKR</strong> · Pita Kotte, Sri Lanka
        </span>
      </div>

      {/* SECTION 1: Catering Quote & Kitchen Portion Run Sheet */}
      {section === "quote" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
            gap: "1.25rem",
          }}
        >
          {/* Left: Quote Builder */}
          <div
            className="glass-panel"
            style={{
              padding: "1.4rem",
              borderRadius: "18px",
              border: "1px solid var(--border-glass)",
              display: "flex",
              flexDirection: "column",
              gap: "1rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <Sparkles size={18} color="var(--color-gold)" />
              <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#fff" }}>
                Catering Quote Builder (LKR)
              </h3>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <label style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                Event Type
                <select
                  value={eventTypeId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setEventTypeId(nextId);
                    const found = EVENT_TYPES.find((t) => t.id === nextId);
                    if (found?.urgent) setIncludeUrgent(true);
                  }}
                  style={inputStyle}
                >
                  {EVENT_TYPES.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.label}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                Guest Count (Headcount)
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={guestCount}
                  onChange={(e) => setGuestCount(Number(e.target.value))}
                  style={inputStyle}
                />
              </label>
            </div>

            <label style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
              Catering Package
              <select
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                style={inputStyle}
              >
                {CATERING_PACKAGES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatLkr(p.perHeadLkr)}/head (min {p.minGuests})
                  </option>
                ))}
              </select>
            </label>
            <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "-0.5rem" }}>
              Includes: {pkg.includes}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <label style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                Client Name
                <input
                  type="text"
                  placeholder="e.g. Nimal Perera"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  style={inputStyle}
                />
              </label>
              <label style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                Client Phone / WhatsApp
                <input
                  type="text"
                  placeholder="+94 77 123 4567"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  style={inputStyle}
                />
              </label>
              <label style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                Event Date
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  style={inputStyle}
                />
              </label>
              <label style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                Wait / Service Staff ({formatLkr(3500)} each)
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={staffCount}
                  onChange={(e) => setStaffCount(Number(e.target.value))}
                  style={inputStyle}
                />
              </label>
            </div>

            <label style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
              Event Venue / Delivery Address
              <input
                type="text"
                placeholder="e.g. Battaramulla / Nugegoda / Kotte"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                style={inputStyle}
              />
            </label>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", fontSize: "0.82rem", color: "#e2e8f0" }}>
              <label style={checkboxStyle}>
                <input
                  type="checkbox"
                  checked={includeTableware}
                  onChange={(e) => setIncludeTableware(e.target.checked)}
                />
                Tableware & Setting ({formatLkr(350)}/head)
              </label>
              <label style={checkboxStyle}>
                <input
                  type="checkbox"
                  checked={includeDelivery}
                  onChange={(e) => setIncludeDelivery(e.target.checked)}
                />
                Delivery & Setup ({formatLkr(6500)})
              </label>
              <label style={checkboxStyle}>
                <input
                  type="checkbox"
                  checked={includeUrgent}
                  onChange={(e) => setIncludeUrgent(e.target.checked)}
                />
                Short-Notice &lt;48h ({formatLkr(5000)})
              </label>
            </div>

            {/* Urban Life Sister Brand Cross-Sell */}
            <div
              style={{
                borderTop: "1px solid var(--border-glass)",
                paddingTop: "0.85rem",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.82rem", color: "var(--color-gold)", marginBottom: "0.5rem", fontWeight: 600 }}>
                <Gift size={15} /> Urban Life Add-ons (Cakes & Flowers)
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.45rem" }}>
                {URBAN_LIFE_ADDONS.map((addon) => (
                  <label
                    key={addon.id}
                    style={{
                      ...checkboxStyle,
                      padding: "0.45rem 0.6rem",
                      borderRadius: "8px",
                      border: selectedUlAddons[addon.id]
                        ? "1px solid var(--border-gold)"
                        : "1px solid var(--border-glass)",
                      background: selectedUlAddons[addon.id]
                        ? "rgba(226, 185, 112, 0.1)"
                        : "rgba(255,255,255,0.02)",
                      fontSize: "0.76rem",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(selectedUlAddons[addon.id])}
                      onChange={() =>
                        setSelectedUlAddons((prev) => ({
                          ...prev,
                          [addon.id]: !prev[addon.id],
                        }))
                      }
                    />
                    <span>
                      {addon.name} <strong style={{ color: "var(--color-gold)" }}>({formatLkr(addon.priceLkr)})</strong>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Summary + Kitchen Portion Run Sheet */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            <div
              className="glass-panel"
              style={{
                padding: "1.4rem",
                borderRadius: "18px",
                border: "1px solid var(--border-gold)",
                display: "flex",
                flexDirection: "column",
                gap: "0.85rem",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#fff" }}>
                Estimate Summary
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", fontSize: "0.86rem", color: "#cbd5e1" }}>
                <Row label={`${pkg.name} (×${quote.pax})`} value={formatLkr(quote.pkgTotal)} />
                {quote.staffTotal > 0 && <Row label={`Service Staff (×${staffCount})`} value={formatLkr(quote.staffTotal)} />}
                {quote.tablewareTotal > 0 && <Row label="Tableware & Setting" value={formatLkr(quote.tablewareTotal)} />}
                {quote.deliveryTotal > 0 && <Row label="Delivery & Setup" value={formatLkr(quote.deliveryTotal)} />}
                {quote.urgentTotal > 0 && <Row label="Short-Notice Prep" value={formatLkr(quote.urgentTotal)} />}
                {quote.ulTotal > 0 && <Row label="Urban Life Add-ons" value={formatLkr(quote.ulTotal)} />}
                <div style={{ borderTop: "1px solid var(--border-glass)", paddingTop: "0.55rem", marginTop: "0.25rem" }}>
                  <Row label="Total Estimate" value={formatLkr(quote.grandTotal)} bold gold />
                </div>
                {quote.depositPct > 0 && (
                  <>
                    <Row label={`Advance Deposit (${quote.depositPct}%)`} value={formatLkr(quote.depositDue)} />
                    <Row label="Balance Due" value={formatLkr(quote.balanceDue)} />
                  </>
                )}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.4rem" }}>
                <button
                  type="button"
                  onClick={() => handleCopy(quoteMessage, setCopiedQuote)}
                  style={primaryBtnStyle}
                >
                  {copiedQuote ? <Check size={15} /> : <Copy size={15} />}
                  {copiedQuote ? "Copied Quote!" : "Copy Quote"}
                </button>
                <a
                  href={`https://wa.me/${toWaDigits(customerPhone)}?text=${encodeURIComponent(quoteMessage)}`}
                  target="_blank"
                  rel="noreferrer"
                  style={waBtnStyle}
                >
                  <MessageCircle size={15} />
                  Send via WhatsApp
                </a>
                <button type="button" onClick={() => window.print()} style={secondaryBtnStyle}>
                  <Printer size={15} />
                  Print Sheet
                </button>
              </div>
            </div>

            {/* Kitchen Portion Consistency Run Sheet */}
            <div
              className="glass-panel"
              style={{
                padding: "1.4rem",
                borderRadius: "18px",
                border: "1px solid var(--border-glass)",
                display: "flex",
                flexDirection: "column",
                gap: "0.75rem",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <ChefHat size={18} color="#4ade80" />
                  <h3 style={{ margin: 0, fontSize: "1rem", color: "#fff" }}>
                    Kitchen Portion Run Sheet
                  </h3>
                </div>
                <span style={{ fontSize: "0.76rem", color: "#4ade80", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <Users size={13} /> {portionSheet.headcount} guests (+5% = {portionSheet.bufferHeadcount})
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                {portionSheet.lines.map((line) => (
                  <div
                    key={line.item}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.5rem 0.7rem",
                      borderRadius: "10px",
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid var(--border-glass)",
                      fontSize: "0.82rem",
                    }}
                  >
                    <div>
                      <div style={{ color: "#f1f5f9", fontWeight: 500 }}>{line.item}</div>
                      <div style={{ color: "#94a3b8", fontSize: "0.72rem" }}>{line.note}</div>
                    </div>
                    <strong style={{ color: "#4ade80" }}>{line.qty}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: Grab N Go Menu & WhatsApp Pickup Queue */}
      {section === "gng" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {/* Quick WhatsApp Order Ready Ping */}
          <div
            className="glass-panel"
            style={{
              padding: "1.25rem",
              borderRadius: "18px",
              border: "1px solid var(--border-gold)",
              display: "flex",
              flexDirection: "column",
              gap: "0.8rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
              <h3 style={{ margin: 0, fontSize: "1rem", color: "#fff", display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <MessageCircle size={17} color="#4ade80" /> Quick WhatsApp Pickup-Ready Ping
              </h3>
              <span style={{ fontSize: "0.76rem", color: "var(--color-text-muted)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <Clock size={13} /> Lunch {GRAB_N_GO_SHIFTS.lunch.hours} · Dinner {GRAB_N_GO_SHIFTS.dinner.hours}
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.7rem" }}>
              <input
                type="text"
                placeholder="Order # (e.g. GNG-104)"
                value={pickupOrderNo}
                onChange={(e) => setPickupOrderNo(e.target.value)}
                style={inputStyle}
              />
              <input
                type="text"
                placeholder="Customer Name"
                value={pickupCustomer}
                onChange={(e) => setPickupCustomer(e.target.value)}
                style={inputStyle}
              />
              <input
                type="text"
                placeholder="WhatsApp (+94 77 ...)"
                value={pickupPhone}
                onChange={(e) => setPickupPhone(e.target.value)}
                style={inputStyle}
              />
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button type="button" onClick={() => handleCopy(pickupMessage, setPickupCopied)} style={secondaryBtnStyle}>
                  {pickupCopied ? <Check size={14} /> : <Copy size={14} />}
                  {pickupCopied ? "Copied" : "Copy"}
                </button>
                <a
                  href={`https://wa.me/${toWaDigits(pickupPhone || "94741841842")}?text=${encodeURIComponent(pickupMessage)}`}
                  target="_blank"
                  rel="noreferrer"
                  style={waBtnStyle}
                >
                  <MessageCircle size={14} /> Send Ping
                </a>
              </div>
            </div>
          </div>

          {/* Shift Filter & Menu Stock Grid */}
          <div className="glass-panel" style={{ padding: "1.25rem", borderRadius: "18px", border: "1px solid var(--border-glass)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.7rem", marginBottom: "1rem" }}>
              <h3 style={{ margin: 0, fontSize: "1rem", color: "#fff" }}>
                Grab N Go Menu & Shift Availability ({filteredMenu.length} items)
              </h3>
              <div style={{ display: "flex", gap: "0.45rem" }}>
                {[
                  { id: "all", label: "All Shifts" },
                  { id: "lunch", label: "Lunch (11:30–4 PM)" },
                  { id: "dinner", label: "Dinner (5–11 PM)" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setShiftFilter(f.id)}
                    style={{
                      padding: "0.4rem 0.75rem",
                      borderRadius: "8px",
                      border: shiftFilter === f.id ? "1px solid var(--border-gold)" : "1px solid var(--border-glass)",
                      background: shiftFilter === f.id ? "rgba(226,185,112,0.16)" : "rgba(255,255,255,0.03)",
                      color: shiftFilter === f.id ? "var(--color-gold)" : "var(--color-text-muted)",
                      fontSize: "0.78rem",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "0.65rem" }}>
              {filteredMenu.map((item) => {
                const inStock = stockMap[item.id] !== false;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleStock(item.id)}
                    style={{
                      textAlign: "left",
                      padding: "0.75rem 0.85rem",
                      borderRadius: "12px",
                      border: inStock ? "1px solid var(--border-glass)" : "1px solid rgba(239,68,68,0.45)",
                      background: inStock ? "rgba(255,255,255,0.03)" : "rgba(239,68,68,0.08)",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      gap: "4px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                      <span style={{ fontSize: "0.7rem", color: "#94a3b8", textTransform: "uppercase" }}>
                        {item.category} · {item.shift}
                      </span>
                      <span
                        style={{
                          fontSize: "0.68rem",
                          padding: "2px 6px",
                          borderRadius: "99px",
                          background: inStock ? "rgba(74,222,128,0.15)" : "rgba(239,68,68,0.2)",
                          color: inStock ? "#4ade80" : "#f87171",
                          fontWeight: 600,
                        }}
                      >
                        {inStock ? "In Stock" : "Sold Out"}
                      </span>
                    </div>
                    <div style={{ color: inStock ? "#f8fafc" : "#94a3b8", fontWeight: 600, fontSize: "0.86rem" }}>
                      {item.name}
                    </div>
                    <div style={{ color: "var(--color-gold)", fontWeight: 700, fontSize: "0.84rem" }}>
                      {formatLkr(item.priceLkr)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: Outlets & Sister Brands */}
      {section === "outlets" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1rem" }}>
          {URBAN_EATS_OUTLETS.map((outlet) => (
            <div
              key={outlet.id}
              className="glass-panel"
              style={{
                padding: "1.3rem",
                borderRadius: "16px",
                border: "1px solid var(--border-glass)",
                display: "flex",
                flexDirection: "column",
                gap: "0.5rem",
              }}
            >
              <div style={{ color: "var(--color-gold)", fontWeight: 700, fontSize: "1rem" }}>
                {outlet.name}
              </div>
              <div style={{ color: "#e2e8f0", fontSize: "0.84rem" }}>📍 {outlet.address}</div>
              <div style={{ color: "#cbd5e1", fontSize: "0.84rem" }}>
                📞 {outlet.phone}
                {outlet.hotline ? ` / ${outlet.hotline}` : ""}
              </div>
              <div style={{ color: "#94a3b8", fontSize: "0.8rem" }}>🕒 {outlet.hours}</div>
              <a
                href={`https://wa.me/${toWaDigits(outlet.phone)}`}
                target="_blank"
                rel="noreferrer"
                style={{ ...waBtnStyle, marginTop: "0.5rem", width: "fit-content" }}
              >
                <MessageCircle size={14} /> Open WhatsApp
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Row({ label, value, bold = false, gold = false }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <span style={{ color: bold ? "#fff" : "#cbd5e1", fontWeight: bold ? 700 : 400 }}>{label}</span>
      <span style={{ color: gold ? "var(--color-gold)" : bold ? "#fff" : "#e2e8f0", fontWeight: bold ? 700 : 600 }}>
        {value}
      </span>
    </div>
  );
}

const inputStyle = {
  width: "100%",
  marginTop: "4px",
  background: "#0c1d15",
  border: "1px solid var(--border-glass)",
  borderRadius: "10px",
  padding: "0.58rem 0.75rem",
  color: "#fff",
  fontSize: "0.84rem",
  outline: "none",
};

const checkboxStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  cursor: "pointer",
};

const primaryBtnStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  padding: "0.55rem 0.9rem",
  borderRadius: "10px",
  border: "1px solid var(--border-gold)",
  background: "rgba(226,185,112,0.18)",
  color: "var(--color-gold)",
  fontWeight: 600,
  fontSize: "0.82rem",
  cursor: "pointer",
};

const secondaryBtnStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  padding: "0.55rem 0.9rem",
  borderRadius: "10px",
  border: "1px solid var(--border-glass)",
  background: "rgba(255,255,255,0.05)",
  color: "#e2e8f0",
  fontWeight: 600,
  fontSize: "0.82rem",
  cursor: "pointer",
};

const waBtnStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  padding: "0.55rem 0.9rem",
  borderRadius: "10px",
  border: "1px solid #25D366",
  background: "rgba(37, 211, 102, 0.16)",
  color: "#4ade80",
  fontWeight: 600,
  fontSize: "0.82rem",
  textDecoration: "none",
};
