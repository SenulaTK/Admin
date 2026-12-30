"use client";

import { Check, CheckCircle2, Copy, Mail, MessageCircle, Send, X } from "lucide-react";
import { motion } from "framer-motion";
import { useLanguage } from "../../context/LanguageContext";

export default function InquiryNoteModal({
  buildPendingInquiryNoteText,
  copiedInquiry,
  handleSendInquiryNote,
  inquiryEmail,
  inquiryFeedback,
  inquiryIsSending,
  inquiryModalBooking,
  inquiryNoteText,
  inquiryPhone,
  setCopiedInquiry,
  setInquiryEmail,
  setInquiryFeedback,
  setInquiryModalBooking,
  setInquiryNoteText,
  setInquiryPhone,
}) {
  const { t } = useLanguage();
  return (inquiryModalBooking && (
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
                backdropFilter: "blur(6px)",
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                transition={{ duration: 0.2 }}
                className="glass-panel"
                style={{
                  maxWidth: "660px",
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
                <button
                  type="button"
                  onClick={() => {
                    setInquiryModalBooking(null);
                    setInquiryFeedback(null);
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
                    <MessageCircle size={22} color="var(--color-gold)" />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700, color: "var(--color-gold)" }}>
                      {t("admin.inquiryModalTitleFull", "Send Booking Inquiry & Provisional Hold Note")}
                    </h3>
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--color-text-muted)" }}>
                      {t("admin.inquiryModalSub", "Dispatch inquiry summary and provisional hold details directly to the guest's WhatsApp or Email while keeping status Pending.")}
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
                  <div>{t("admin.refLabel", "Ref:")} <strong style={{ color: "var(--color-gold)" }}>{inquiryModalBooking.id}</strong></div>
                  <div>{t("admin.guestLabel", "Guest:")} <strong style={{ color: "#fff" }}>{inquiryModalBooking.guest?.fullName || t("admin.colGuest", "Guest")}</strong></div>
                  <div>{t("admin.stayLabel", "Stay:")} <span style={{ color: "#a7f3d0" }}>{inquiryModalBooking.stay?.checkIn} &rarr; {inquiryModalBooking.stay?.checkOut}</span> ({inquiryModalBooking.stay?.nights || 1} {t("admin.nightsUnit", "Night(s)")})</div>
                  <div>{t("admin.statusLabelColon", "Status:")} <strong style={{ color: "var(--color-gold)", textTransform: "uppercase" }}>{inquiryModalBooking.status || "pending"}</strong></div>
                </div>

                {/* Contact Coordinates */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "0.8rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                      {t("admin.whatsappPhoneLabel", "WhatsApp Phone Number:")}
                    </label>
                    <input
                      type="text"
                      value={inquiryPhone}
                      onChange={(e) => setInquiryPhone(e.target.value)}
                      placeholder="e.g. +1 555 010 0000"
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
                      value={inquiryEmail}
                      onChange={(e) => setInquiryEmail(e.target.value)}
                      placeholder="e.g. guest@example.com"
                      className="admin-input"
                      style={{ width: "100%", padding: "8px 10px", fontSize: "0.85rem", borderRadius: "8px" }}
                    />
                  </div>
                </div>

                {/* Editable Inquiry Note Content */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                    <label style={{ fontSize: "0.82rem", color: "var(--color-text-muted)", fontWeight: 600 }}>
                      {t("admin.inquiryContentLabel", "Inquiry Note Content (Editable before sending):")}
                    </label>
                    <button
                      type="button"
                      onClick={() => setInquiryNoteText(buildPendingInquiryNoteText(inquiryModalBooking))}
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
                    rows={11}
                    value={inquiryNoteText}
                    onChange={(e) => setInquiryNoteText(e.target.value)}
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
                {inquiryFeedback && (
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
                      <span>{inquiryFeedback.message}</span>
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                      {inquiryFeedback.waUrl && (
                        <a
                          href={inquiryFeedback.waUrl}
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
                      {inquiryFeedback.mailtoUrl && (
                        <a
                          href={inquiryFeedback.mailtoUrl}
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
                    disabled={inquiryIsSending}
                    onClick={() => handleSendInquiryNote({ whatsapp: true, email: true })}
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
                    <span>{inquiryIsSending ? t("admin.sendingBtn", "Sending...") : t("admin.sendWaEmail", "Send via WhatsApp & Email")}</span>
                  </button>

                  {inquiryPhone && (
                    <button
                      type="button"
                      disabled={inquiryIsSending}
                      onClick={() => handleSendInquiryNote({ whatsapp: true, email: false })}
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

                  {inquiryEmail && (
                    <button
                      type="button"
                      disabled={inquiryIsSending}
                      onClick={() => handleSendInquiryNote({ whatsapp: false, email: true })}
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
                      navigator.clipboard.writeText(inquiryNoteText);
                      setCopiedInquiry(true);
                      setTimeout(() => setCopiedInquiry(false), 2000);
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
                    {copiedInquiry ? <Check size={14} color="#4ade80" /> : <Copy size={14} />}
                    <span>{copiedInquiry ? t("admin.copiedBtn", "Copied!") : t("admin.copyTextBtn", "Copy Text")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setInquiryModalBooking(null);
                      setInquiryFeedback(null);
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
