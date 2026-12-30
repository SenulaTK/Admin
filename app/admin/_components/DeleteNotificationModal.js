"use client";

import { AlertTriangle, Trash2, X } from "lucide-react";
import { motion } from "framer-motion";
import { useLanguage } from "../../context/LanguageContext";

export default function DeleteNotificationModal({
  confirmDeleteNotification,
  isDeletingNotif,
  pendingDeleteNotification,
  setPendingDeleteNotification,
}) {
  const { t } = useLanguage();
  return (pendingDeleteNotification && (
            <div
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "20px",
                background: "rgba(0, 0, 0, 0.8)",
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
                  maxWidth: "500px",
                  width: "100%",
                  borderRadius: "20px",
                  border: "1px solid rgba(239, 68, 68, 0.4)",
                  background: "linear-gradient(145deg, #120909 0%, #080404 100%)",
                  boxShadow: "0 25px 60px rgba(0, 0, 0, 0.9)",
                  padding: "24px",
                  position: "relative",
                }}
              >
                <button
                  type="button"
                  onClick={() => setPendingDeleteNotification(null)}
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

                <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "50%",
                      background: "rgba(239, 68, 68, 0.15)",
                      border: "1px solid rgba(239, 68, 68, 0.35)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#ef4444",
                      flexShrink: 0,
                    }}
                  >
                    <AlertTriangle size={24} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: "1.2rem", color: "#fff", margin: 0, fontWeight: 600 }}>
                      {t("admin.deleteAlertTitle", "Delete Notification Alert?")}
                    </h3>
                    <p style={{ color: "#fca5a5", fontSize: "0.82rem", margin: "2px 0 0 0" }}>
                      {t("admin.deleteAlertDesc", "This permanently removes the notification alert from the inbox.")}
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    background: "rgba(0,0,0,0.5)",
                    borderRadius: "12px",
                    padding: "14px",
                    marginBottom: "20px",
                    border: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <strong style={{ display: "block", color: "#fff", fontSize: "0.92rem", marginBottom: "6px" }}>
                    {pendingDeleteNotification.title || "Booking Alert"}
                  </strong>
                  <p
                    style={{
                      color: "rgba(255,255,255,0.7)",
                      fontSize: "0.8rem",
                      lineHeight: 1.45,
                      margin: 0,
                      maxHeight: "120px",
                      overflowY: "auto",
                      whiteSpace: "pre-line",
                      fontFamily: "monospace",
                    }}
                  >
                    {pendingDeleteNotification.message}
                  </p>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteNotification(null)}
                    disabled={isDeletingNotif}
                    style={{
                      background: "rgba(255,255,255,0.08)",
                      border: "1px solid rgba(255,255,255,0.15)",
                      color: "#fff",
                      borderRadius: "10px",
                      padding: "8px 16px",
                      fontSize: "0.88rem",
                      cursor: "pointer",
                    }}
                  >
                    {t("admin.cancelBtn", "Cancel")}
                  </button>

                  <button
                    type="button"
                    onClick={confirmDeleteNotification}
                    disabled={isDeletingNotif}
                    style={{
                      background: "#dc2626",
                      border: "1px solid #ef4444",
                      color: "#fff",
                      borderRadius: "10px",
                      padding: "8px 18px",
                      fontSize: "0.88rem",
                      fontWeight: 600,
                      cursor: isDeletingNotif ? "not-allowed" : "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Trash2 size={15} />
                    <span>{isDeletingNotif ? t("admin.savingBtn", "Saving...") : t("admin.deleteBtn", "Delete")}</span>
                  </button>
                </div>
              </motion.div>
            </div>
          )) || null;
}
