"use client";

import { useLanguage } from "../../context/LanguageContext";

export default function ConfirmDialogModal({
  confirmDialog,
  setConfirmDialog,
}) {
  const { t } = useLanguage();
  return (confirmDialog && (
        <div
          className="admin-confirm-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-confirm-title"
          onClick={() => {
            confirmDialog.resolve(false);
            setConfirmDialog(null);
          }}
        >
          <div className="admin-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <h4 id="admin-confirm-title" className="admin-confirm-title">{confirmDialog.title}</h4>
            <p className="admin-confirm-message">{confirmDialog.message}</p>
            <div className="admin-confirm-actions">
              <button
                type="button"
                className="admin-pill-btn"
                onClick={() => {
                  confirmDialog.resolve(false);
                  setConfirmDialog(null);
                }}
              >
                {t("admin.cancelBtn", "Cancel")}
              </button>
              <button
                type="button"
                className="admin-pill-btn"
                style={{
                  background: confirmDialog.danger ? "rgba(239, 68, 68, 0.2)" : "rgba(226, 185, 112, 0.2)",
                  borderColor: confirmDialog.danger ? "rgba(239, 68, 68, 0.55)" : "var(--color-gold)",
                  color: confirmDialog.danger ? "#fca5a5" : "var(--color-gold)",
                }}
                onClick={() => {
                  confirmDialog.resolve(true);
                  setConfirmDialog(null);
                }}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )) || null;
}
