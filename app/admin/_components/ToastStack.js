"use client";



export default function ToastStack({
  setToasts,
  toasts,
}) {
  return (toasts.length > 0 && (
        <div className="admin-toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`admin-toast admin-toast-${t.type}`}>
              <span>{t.message}</span>
              <button
                type="button"
                className="admin-toast-close"
                aria-label="Dismiss notification"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )) || null;
}
