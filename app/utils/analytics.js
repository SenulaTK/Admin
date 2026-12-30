/**
 * Client-side analytics event helpers for GA4 (gtag), Meta Pixel (fbq),
 * and TikTok Pixel (ttq). Safely no-op when tracking IDs are not configured.
 */

export function trackBookingOpen({ source = "cta", roomType = null, mealPlan = null, guests = null } = {}) {
  if (typeof window === "undefined") return;
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", "open_booking_engine", {
        event_category: "booking",
        source,
        ...(roomType ? { room_type: roomType } : {}),
        ...(mealPlan ? { meal_plan: mealPlan } : {}),
        ...(guests ? { guests } : {}),
      });
    }
    if (typeof window.fbq === "function") {
      window.fbq("track", "InitiateCheckout", {
        content_name: roomType || "Glamping Cabana",
        content_category: "Glamping Stay",
      });
    }
    if (window.ttq && typeof window.ttq.track === "function") {
      window.ttq.track("InitiateCheckout", { content_name: roomType || "Glamping Cabana" });
    }
  } catch {
    // Never block UX for analytics errors
  }
}

export function trackBookingSubmitted({ bookingId = "", totalAmount = 0, nights = 1, guests = 2 } = {}) {
  if (typeof window === "undefined") return;
  try {
    const value = Number(totalAmount) || 0;
    if (typeof window.gtag === "function") {
      window.gtag("event", "booking_submitted", {
        event_category: "booking",
        transaction_id: bookingId,
        currency: "LKR",
        value,
        nights,
        guests,
      });
    }
    if (typeof window.fbq === "function") {
      window.fbq("track", "Lead", {
        currency: "LKR",
        value,
        content_name: "Direct Cabana Booking",
      });
    }
    if (window.ttq && typeof window.ttq.track === "function") {
      window.ttq.track("SubmitForm", { currency: "LKR", value });
    }
  } catch {
    // Never block UX for analytics errors
  }
}

export function trackWhatsAppClick({ source = "floating_button" } = {}) {
  if (typeof window === "undefined") return;
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", "whatsapp_click", {
        event_category: "engagement",
        source,
      });
    }
    if (typeof window.fbq === "function") {
      window.fbq("track", "Contact", { content_name: "WhatsApp Inquiry" });
    }
    if (window.ttq && typeof window.ttq.track === "function") {
      window.ttq.track("Contact", { content_name: "WhatsApp Inquiry" });
    }
  } catch {
    // Never block UX for analytics errors
  }
}
