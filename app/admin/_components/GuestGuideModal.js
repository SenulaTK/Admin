"use client";

import { Check, CheckCircle2, Compass, Copy, Mail, MapPin, MessageCircle, Send, Sparkles, X } from "lucide-react";
import { motion } from "framer-motion";
import { useLanguage } from "../../context/LanguageContext";

export default function GuestGuideModal({
  buildGuideMessageText,
  copiedGuideText,
  guideEmail,
  guideFeedback,
  guideGuestName,
  guideIsSending,
  guideMessageText,
  guideModalBooking,
  guidePhone,
  guideSubject,
  guideTemplateType,
  handleSendGuestGuide,
  setCopiedGuideText,
  setGuideEmail,
  setGuideFeedback,
  setGuideMessageText,
  setGuideModalBooking,
  setGuidePhone,
  setGuideSubject,
  setGuideTemplateType,
}) {
  const { t } = useLanguage();
  return (guideModalBooking && (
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
                    setGuideModalBooking(null);
                    setGuideFeedback(null);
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
                  aria-label={t("admin.closeBtn", "Close")}
                >
                  <X size={20} />
                </button>

                {/* Modal Header */}
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
                  <div
                    style={{
                      background: "rgba(226, 185, 112, 0.2)",
                      border: "1px solid rgba(226, 185, 112, 0.5)",
                      borderRadius: "10px",
                      padding: "8px",
                      display: "flex",
                    }}
                  >
                    <Compass size={22} color="var(--color-gold)" />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700, color: "var(--color-gold)" }}>
                      {t("admin.guestGuideModalTitle", "Send Stay Experience & Activity Guide")}
                    </h3>
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--color-text-muted)" }}>
                      {t("admin.guestGuideModalSub", "Dispatch pre-arrival activity guides or long-stay experiences to guest via WhatsApp or Email.")}
                    </p>
                  </div>
                </div>

                {/* Booking Context Pill */}
                <div
                  style={{
                    background: "rgba(255, 255, 255, 0.04)",
                    borderRadius: "10px",
                    padding: "10px 14px",
                    marginBottom: "16px",
                    border: "1px solid var(--border-glass)",
                    fontSize: "0.84rem",
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "12px",
                    alignItems: "center",
                  }}
                >
                  <div>{t("admin.refLabel", "Ref:")} <strong style={{ color: "var(--color-gold)" }}>{guideModalBooking.id}</strong></div>
                  <div>{t("admin.guestLabel", "Guest:")} <strong style={{ color: "#fff" }}>{guideGuestName || t("admin.colGuest", "Guest")}</strong></div>
                  <div>{t("admin.stayLabel", "Stay:")} <span style={{ color: "#a7f3d0" }}>{guideModalBooking.stay?.checkIn} &rarr; {guideModalBooking.stay?.checkOut}</span> ({guideModalBooking.stay?.nights || 1} {t("admin.nightsUnit", "Night(s)")})</div>
                </div>

                {/* Template Preset Selector */}
                <div style={{ marginBottom: "16px" }}>
                  <label style={{ display: "block", fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: "8px", fontWeight: 600 }}>
                    {t("admin.selectGuideTemplate", "Select Guide Template:")}
                  </label>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setGuideTemplateType("pre_stay_2_weeks");
                        setGuideSubject("🌿 Important Information & Activities for Your Upcoming Stay - Your Property");
                        setGuideMessageText(buildGuideMessageText(guideModalBooking, "pre_stay_2_weeks"));
                      }}
                      style={{
                        padding: "7px 13px",
                        borderRadius: "8px",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        cursor: "pointer",
                        border: guideTemplateType === "pre_stay_2_weeks" ? "1.5px solid var(--color-gold)" : "1px solid var(--border-glass)",
                        background: guideTemplateType === "pre_stay_2_weeks" ? "rgba(226, 185, 112, 0.25)" : "rgba(255,255,255,0.04)",
                        color: guideTemplateType === "pre_stay_2_weeks" ? "#fff" : "var(--color-text-muted)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      <Sparkles size={13} color="var(--color-gold)" />
                      <span>{t("admin.preset2WeeksPreArrival", "Pre-Arrival Guide")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setGuideTemplateType("during_stay_activities");
                        setGuideSubject("🌿 Curated Activities & Experiences During Your Stay - Your Property");
                        setGuideMessageText(buildGuideMessageText(guideModalBooking, "during_stay_activities"));
                      }}
                      style={{
                        padding: "7px 13px",
                        borderRadius: "8px",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        cursor: "pointer",
                        border: guideTemplateType === "during_stay_activities" ? "1.5px solid var(--color-gold)" : "1px solid var(--border-glass)",
                        background: guideTemplateType === "during_stay_activities" ? "rgba(226, 185, 112, 0.25)" : "rgba(255,255,255,0.04)",
                        color: guideTemplateType === "during_stay_activities" ? "#fff" : "var(--color-text-muted)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      <MapPin size={13} color="var(--color-gold)" />
                      <span>{t("admin.presetActivitiesGuide", "Activities Guide (Long Stay / In-Stay)")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setGuideTemplateType("custom");
                        setGuideSubject(`🌿 Information Regarding Your Stay [${guideModalBooking.id}] - Your Property`);
                        setGuideMessageText(buildGuideMessageText(guideModalBooking, "custom"));
                      }}
                      style={{
                        padding: "7px 13px",
                        borderRadius: "8px",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        cursor: "pointer",
                        border: guideTemplateType === "custom" ? "1.5px solid var(--color-gold)" : "1px solid var(--border-glass)",
                        background: guideTemplateType === "custom" ? "rgba(226, 185, 112, 0.25)" : "rgba(255,255,255,0.04)",
                        color: guideTemplateType === "custom" ? "#fff" : "var(--color-text-muted)",
                      }}
                    >
                      {t("admin.presetCustomMessage", "Custom Message")}
                    </button>
                  </div>
                </div>

                {/* Contact Coordinates */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "0.8rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                      {t("admin.whatsappPhoneLabel", "WhatsApp Phone Number:")}
                    </label>
                    <input
                      type="text"
                      value={guidePhone}
                      onChange={(e) => setGuidePhone(e.target.value)}
                      placeholder="e.g. 5550100000 or +15550100000"
                      className="admin-input"
                      style={{ width: "100%", padding: "8px 10px", fontSize: "0.85rem", borderRadius: "8px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "0.8rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                      {t("admin.guestEmailLabel", "Guest Email Address:")}
                    </label>
                    <input
                      type="email"
                      value={guideEmail}
                      onChange={(e) => setGuideEmail(e.target.value)}
                      placeholder="e.g. guest@example.com"
                      className="admin-input"
                      style={{ width: "100%", padding: "8px 10px", fontSize: "0.85rem", borderRadius: "8px" }}
                    />
                  </div>
                </div>

                {/* Message Subject */}
                <div style={{ marginBottom: "14px" }}>
                  <label style={{ display: "block", fontSize: "0.8rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                    {t("admin.emailSubjectLabel", "Email Subject Line:")}
                  </label>
                  <input
                    type="text"
                    value={guideSubject}
                    onChange={(e) => setGuideSubject(e.target.value)}
                    className="admin-input"
                    style={{ width: "100%", padding: "8px 10px", fontSize: "0.85rem", borderRadius: "8px" }}
                  />
                </div>

                {/* Message Editor */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                    <label style={{ fontSize: "0.82rem", color: "var(--color-text-muted)", fontWeight: 600 }}>
                      {t("admin.messageContentEditableLabel", "Message Content (Fully Editable before sending):")}
                    </label>
                    <button
                      type="button"
                      onClick={() => setGuideMessageText(buildGuideMessageText(guideModalBooking, guideTemplateType))}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "var(--color-gold)",
                        fontSize: "0.76rem",
                        cursor: "pointer",
                        textDecoration: "underline",
                      }}
                    >
                      {t("admin.resetTemplate", "Reset Template")}
                    </button>
                  </div>
                  <textarea
                    rows={10}
                    value={guideMessageText}
                    onChange={(e) => setGuideMessageText(e.target.value)}
                    className="admin-input"
                    style={{
                      width: "100%",
                      padding: "12px 14px",
                      fontSize: "0.83rem",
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

                {/* Dispatch Feedback Alert */}
                {guideFeedback && (
                  <div
                    style={{
                      background: "rgba(34, 197, 94, 0.15)",
                      border: "1px solid rgba(34, 197, 94, 0.45)",
                      borderRadius: "12px",
                      padding: "12px 14px",
                      marginBottom: "16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#4ade80", fontWeight: 600, fontSize: "0.88rem" }}>
                      <CheckCircle2 size={16} />
                      <span>{guideFeedback.message}</span>
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                      {guideFeedback.waUrl && (
                        <a
                          href={guideFeedback.waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            background: "#25D366",
                            color: "#000",
                            borderRadius: "7px",
                            padding: "5px 12px",
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                          }}
                        >
                          <MessageCircle size={13} />
                          <span>{t("admin.openWaChat", "Open WhatsApp Chat")}</span>
                        </a>
                      )}
                      {guideFeedback.mailtoUrl && (
                        <a
                          href={guideFeedback.mailtoUrl}
                          style={{
                            background: "rgba(56, 189, 248, 0.2)",
                            border: "1px solid rgba(56, 189, 248, 0.5)",
                            color: "#7dd3fc",
                            borderRadius: "7px",
                            padding: "5px 12px",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                          }}
                        >
                          <Mail size={13} />
                          <span>{t("admin.openEmailApp", "Open in Email App")}</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Dispatch Action Buttons */}
                <div
                  style={{
                    background: "rgba(0,0,0,0.3)",
                    border: "1px solid var(--border-glass)",
                    borderRadius: "12px",
                    padding: "14px 16px",
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  <button
                    type="button"
                    disabled={guideIsSending}
                    onClick={() => handleSendGuestGuide({ whatsapp: true, email: true })}
                    className="btn-gold"
                    style={{
                      padding: "0.7rem 1.3rem",
                      fontSize: "0.85rem",
                      fontWeight: 700,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "7px",
                      cursor: "pointer",
                    }}
                  >
                    <Send size={15} />
                    <span>{guideIsSending ? t("admin.sendingBtn", "Sending...") : t("admin.sendWaEmail", "Send via WhatsApp & Email")}</span>
                  </button>

                  {guidePhone && (
                    <button
                      type="button"
                      disabled={guideIsSending}
                      onClick={() => handleSendGuestGuide({ whatsapp: true, email: false })}
                      style={{
                        background: "rgba(37, 211, 102, 0.2)",
                        border: "1px solid rgba(37, 211, 102, 0.5)",
                        color: "#4ade80",
                        borderRadius: "8px",
                        padding: "0.7rem 1rem",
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

                  {guideEmail && (
                    <button
                      type="button"
                      disabled={guideIsSending}
                      onClick={() => handleSendGuestGuide({ whatsapp: false, email: true })}
                      style={{
                        background: "rgba(56, 189, 248, 0.2)",
                        border: "1px solid rgba(56, 189, 248, 0.5)",
                        color: "#7dd3fc",
                        borderRadius: "8px",
                        padding: "0.7rem 1rem",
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

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(guideMessageText);
                      setCopiedGuideText(true);
                      setTimeout(() => setCopiedGuideText(false), 2000);
                    }}
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid var(--border-glass)",
                      color: "#fff",
                      borderRadius: "8px",
                      padding: "0.7rem 0.95rem",
                      fontSize: "0.82rem",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    {copiedGuideText ? <Check size={14} color="#4ade80" /> : <Copy size={14} />}
                    <span>{copiedGuideText ? t("admin.copiedBtn", "Copied!") : t("admin.copyTextBtn", "Copy Text")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setGuideModalBooking(null);
                      setGuideFeedback(null);
                    }}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--color-text-muted)",
                      padding: "0.7rem 0.95rem",
                      fontSize: "0.82rem",
                      cursor: "pointer",
                      marginLeft: "auto",
                    }}
                  >
                    {t("admin.closeBtn", "Close")}
                  </button>
                </div>
              </motion.div>
            </div>
          )) || null;
}
