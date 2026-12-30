"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Calendar, Check, Copy, Download, ExternalLink, MapPin } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

function formatDisplayDate(yyyymmdd) {
  const clean = String(yyyymmdd || "").replace(/\D/g, "");
  if (clean.length !== 8) return yyyymmdd || "—";
  const y = clean.slice(0, 4);
  const m = Number(clean.slice(4, 6)) - 1;
  const d = Number(clean.slice(6, 8));
  const date = new Date(Number(y), m, d);
  if (Number.isNaN(date.getTime())) return yyyymmdd;
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function CalendarSaveContent() {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [copied, setCopied] = useState(false);

  const title = searchParams.get("text") || "Your Property Stay";
  const datesRaw = searchParams.get("dates") || "";
  const [startRaw = "", endRaw = ""] = datesRaw.split("/");
  const location =
    searchParams.get("location") ||
    "Your Property, 123 Example Road, Your City";
  const details = searchParams.get("details") || "";
  const ref = searchParams.get("ref") || "";

  const googleCalUrl = useMemo(() => {
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: title,
      dates: `${startRaw}/${endRaw || startRaw}`,
      location,
      details,
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }, [title, startRaw, endRaw, location, details]);

  const icsUrl = useMemo(() => {
    const params = new URLSearchParams({
      title,
      start: startRaw,
      end: endRaw || startRaw,
      location,
      details,
      ref,
    });
    return `/api/calendar-ics?${params.toString()}`;
  }, [title, startRaw, endRaw, location, details, ref]);

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/admin");
    }
  };

  const handleCopy = async () => {
    const text = `${title}\nCheck-In: ${formatDisplayDate(startRaw)}\nCheck-Out: ${formatDisplayDate(endRaw || startRaw)}\nLocation: ${location}\n\n${details}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <main
      style={{
        minHeight: "100dvh",
        background: "#07130d",
        color: "#f3f4f6",
        padding: "max(16px, env(safe-area-inset-top, 16px)) 16px max(28px, env(safe-area-inset-bottom, 28px))",
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      <div style={{ maxWidth: "560px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "18px" }}>
        {/* Back Bar */}
        <button
          type="button"
          onClick={handleBack}
          style={{
            alignSelf: "flex-start",
            display: "inline-flex",
            alignItems: "center",
            gap: "10px",
            background: "rgba(255, 255, 255, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.16)",
            color: "#ffffff",
            borderRadius: "12px",
            padding: "12px 18px",
            fontSize: "17px",
            fontWeight: 600,
            cursor: "pointer",
            touchAction: "manipulation",
          }}
        >
          <ArrowLeft size={20} />
          <span>{t("admin.backToAdmin", "Back to Admin")}</span>
        </button>

        {/* Header */}
        <div
          style={{
            background: "linear-gradient(135deg, rgba(66, 133, 244, 0.16) 0%, rgba(16, 40, 28, 0.9) 100%)",
            border: "1px solid rgba(66, 133, 244, 0.4)",
            borderRadius: "18px",
            padding: "20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#93c5fd", fontSize: "15px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "8px" }}>
            <Calendar size={20} />
            <span>{t("admin.saveToCalendar", "Save to Calendar")}</span>
          </div>
          <h1 style={{ margin: 0, fontSize: "23px", lineHeight: 1.3, fontWeight: 800, color: "#ffffff" }}>
            {title}
          </h1>
          <div style={{ marginTop: "14px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <div style={{ background: "rgba(0,0,0,0.32)", borderRadius: "12px", padding: "12px 14px", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ fontSize: "13px", color: "#9ca3af", fontWeight: 600 }}>{t("admin.checkInLabel", "Check-In")}</div>
              <div style={{ fontSize: "17px", fontWeight: 700, color: "#4ade80", marginTop: "2px" }}>
                {formatDisplayDate(startRaw)}
              </div>
            </div>
            <div style={{ background: "rgba(0,0,0,0.32)", borderRadius: "12px", padding: "12px 14px", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ fontSize: "13px", color: "#9ca3af", fontWeight: 600 }}>{t("admin.checkOutLabel", "Check-Out")}</div>
              <div style={{ fontSize: "17px", fontWeight: 700, color: "#facc15", marginTop: "2px" }}>
                {formatDisplayDate(endRaw || startRaw)}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", marginTop: "14px", fontSize: "16px", lineHeight: 1.45, color: "#d1d5db" }}>
            <MapPin size={18} style={{ color: "#e2b970", flexShrink: 0, marginTop: "3px" }} />
            <span>{location}</span>
          </div>
        </div>

        {/* Event Details */}
        {details && (
          <div
            style={{
              background: "rgba(255, 255, 255, 0.04)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              borderRadius: "16px",
              padding: "18px",
            }}
          >
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#e2b970", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "10px" }}>
              {t("admin.eventDetailsTitle", "Event Details")}
            </div>
            <pre
              style={{
                margin: 0,
                fontFamily: "inherit",
                fontSize: "17px",
                lineHeight: 1.6,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                color: "#f3f4f6",
              }}
            >
              {details}
            </pre>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <a
            href={googleCalUrl}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "10px",
              width: "100%",
              padding: "16px 20px",
              borderRadius: "14px",
              background: "#2563eb",
              color: "#ffffff",
              fontSize: "18px",
              fontWeight: 700,
              textDecoration: "none",
              textAlign: "center",
              touchAction: "manipulation",
            }}
          >
            <ExternalLink size={20} />
            <span>{t("admin.openGoogleCal", "Open in Google Calendar")}</span>
          </a>

          <a
            href={icsUrl}
            download
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "10px",
              width: "100%",
              padding: "16px 20px",
              borderRadius: "14px",
              background: "rgba(34, 197, 94, 0.18)",
              border: "1.5px solid rgba(34, 197, 94, 0.5)",
              color: "#4ade80",
              fontSize: "18px",
              fontWeight: 700,
              textDecoration: "none",
              textAlign: "center",
              touchAction: "manipulation",
            }}
          >
            <Download size={20} />
            <span>{t("admin.downloadIcs", "Download Calendar File (.ics)")}</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "10px",
              width: "100%",
              padding: "15px 20px",
              borderRadius: "14px",
              background: "rgba(255, 255, 255, 0.07)",
              border: "1px solid rgba(255, 255, 255, 0.18)",
              color: copied ? "#4ade80" : "#ffffff",
              fontSize: "17px",
              fontWeight: 600,
              cursor: "pointer",
              touchAction: "manipulation",
            }}
          >
            {copied ? <Check size={20} /> : <Copy size={20} />}
            <span>{copied ? t("admin.copiedBtn", "Copied!") : t("admin.copyEventDetails", "Copy Event Details")}</span>
          </button>
        </div>
      </div>
    </main>
  );
}

export default function AdminCalendarPage() {
  return (
    <Suspense
      fallback={
        <main style={{ minHeight: "100dvh", background: "#07130d", color: "#fff", padding: "24px", fontSize: "18px" }}>
          Loading calendar event...
        </main>
      }
    >
      <CalendarSaveContent />
    </Suspense>
  );
}
