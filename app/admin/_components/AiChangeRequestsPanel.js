"use client";

import { useState, useEffect, useCallback } from "react";
import { CheckCircle2, XCircle, ShieldAlert, RefreshCw, ArrowRight, Clock } from "lucide-react";

export default function AiChangeRequestsPanel({
  getActivePass,
  isFullAdmin = false,
  isVisitor = false,
  onBookingMutated,
  t,
}) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [notes, setNotes] = useState({});
  const [feedback, setFeedback] = useState(null);

  const loadRequests = useCallback(async () => {
    if (isVisitor) return;
    const pass = getActivePass?.();
    if (!pass) return;
    setLoading(true);
    try {
      const res = await fetch("/api/assistant/change-request", {
        headers: { "x-admin-passcode": pass },
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.requests)) {
        setRequests(data.requests);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [getActivePass, isVisitor]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleAction = async (requestId, action) => {
    if (!isFullAdmin || busyId) return;
    const pass = getActivePass?.();
    if (!pass) return;
    setBusyId(requestId);
    setFeedback(null);
    try {
      const res = await fetch("/api/assistant/change-request", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": pass,
        },
        body: JSON.stringify({
          requestId,
          action,
          adminNote: notes[requestId] || "",
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setFeedback({ type: "error", text: data?.error || "Action failed." });
      } else {
        setFeedback({ type: "success", text: data.message || "Request updated." });
        await loadRequests();
        if (action === "approve" && typeof onBookingMutated === "function") {
          onBookingMutated();
        }
      }
    } catch {
      setFeedback({ type: "error", text: "Network error processing request." });
    } finally {
      setBusyId(null);
    }
  };

  if (isVisitor) return null;

  const pending = requests.filter((r) => r.status === "pending_review");
  if (pending.length === 0 && !feedback) return null;

  return (
    <div
      className="glass-panel"
      style={{
        padding: "1.4rem 1.6rem",
        borderRadius: "18px",
        border: "1px solid rgba(250, 204, 21, 0.45)",
        background: "linear-gradient(135deg, rgba(250, 204, 21, 0.08) 0%, rgba(11, 28, 20, 0.85) 100%)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "10px",
          flexWrap: "wrap",
          marginBottom: "1rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <ShieldAlert size={20} color="#facc15" />
          <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#fff" }}>
            {t("admin.aiRequestsTitle", "Pending Guest Change & Cancellation Requests")}
          </h3>
          <span
            style={{
              background: "rgba(250, 204, 21, 0.2)",
              color: "#fde047",
              borderRadius: "999px",
              padding: "2px 8px",
              fontSize: "0.74rem",
              fontWeight: 700,
            }}
          >
            {pending.length}
          </span>
        </div>

        <button
          type="button"
          onClick={loadRequests}
          disabled={loading}
          style={{
            background: "rgba(255,255,255,0.06)",
            border: "1px solid var(--border-glass)",
            color: "#fff",
            borderRadius: "8px",
            padding: "5px 10px",
            fontSize: "0.76rem",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
          }}
        >
          <RefreshCw size={13} />
          <span>{t("admin.refreshBtn", "Refresh")}</span>
        </button>
      </div>

      {feedback && (
        <div
          style={{
            marginBottom: "12px",
            padding: "8px 12px",
            borderRadius: "8px",
            fontSize: "0.82rem",
            background:
              feedback.type === "error"
                ? "rgba(239, 68, 68, 0.16)"
                : "rgba(34, 197, 94, 0.16)",
            border:
              feedback.type === "error"
                ? "1px solid rgba(239, 68, 68, 0.4)"
                : "1px solid rgba(34, 197, 94, 0.4)",
            color: feedback.type === "error" ? "#fca5a5" : "#86efac",
          }}
        >
          {feedback.text}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {pending.map((req) => {
          const isCancel = req.requestType === "cancel";
          const isUncancel = req.requestType === "uncancel";
          const cur = req.currentSnapshot || {};
          const next = req.requestedChanges || {};
          return (
            <div
              key={req.id}
              style={{
                background: "rgba(0,0,0,0.4)",
                border: `1px solid ${
                  isCancel
                    ? "rgba(248,113,113,0.4)"
                    : isUncancel
                    ? "rgba(74,222,128,0.4)"
                    : "rgba(226,185,112,0.35)"
                }`,
                borderRadius: "12px",
                padding: "12px 14px",
                fontSize: "0.82rem",
                color: "#e5e7eb",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "8px",
                  marginBottom: "8px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span
                    style={{
                      padding: "2px 8px",
                      borderRadius: "999px",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      background: isCancel
                        ? "rgba(239,68,68,0.2)"
                        : isUncancel
                        ? "rgba(34,197,94,0.2)"
                        : "rgba(226,185,112,0.2)",
                      color: isCancel ? "#fca5a5" : isUncancel ? "#86efac" : "#fde68a",
                    }}
                  >
                    {isCancel
                      ? t("admin.aiReqCancelBadge", "CANCEL")
                      : isUncancel
                      ? t("admin.aiReqUncancelBadge", "RESTORE")
                      : t("admin.aiReqModifyBadge", "MODIFY")}
                  </span>
                  <strong style={{ color: "#fff" }}>{req.bookingId}</strong>
                  <span style={{ color: "#9ca3af" }}>({req.id})</span>
                  <span style={{ color: "#4ade80", fontSize: "0.72rem" }}>
                    ✓ {t("admin.aiReqVerified", "Verified via ID + Name + Last 4")}
                  </span>
                </div>
                <span style={{ color: "#9ca3af", fontSize: "0.72rem", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <Clock size={12} /> {req.createdAt ? new Date(req.createdAt).toLocaleString() : ""}
                </span>
              </div>

              {isCancel || isUncancel ? (
                <div style={{ marginBottom: "8px" }}>
                  <span>
                    {cur.firstName} • {cur.checkIn} <ArrowRight size={12} style={{ verticalAlign: "middle" }} /> {cur.checkOut} ({cur.mealPlan}, Rs. {Number(cur.totalPrice || 0).toLocaleString()} LKR)
                    {isUncancel && (
                      <span style={{ color: "#86efac", marginLeft: "6px", fontSize: "0.76rem" }}>
                        → {t("admin.aiReqRestoresPending", "Reopens as Pending")}
                      </span>
                    )}
                  </span>
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr auto 1fr",
                    gap: "8px",
                    alignItems: "center",
                    background: "rgba(255,255,255,0.03)",
                    borderRadius: "8px",
                    padding: "8px 10px",
                    marginBottom: "8px",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "0.68rem", color: "#9ca3af", textTransform: "uppercase" }}>
                      {t("admin.aiReqCurrent", "Current")}
                    </div>
                    <div>{cur.checkIn} → {cur.checkOut} ({cur.nights}N)</div>
                    <div>{cur.mealPlan} • {cur.extraOption || "None"} • Rs. {Number(cur.totalPrice || 0).toLocaleString()}</div>
                  </div>
                  <ArrowRight size={16} color="#e2b970" />
                  <div>
                    <div style={{ fontSize: "0.68rem", color: "#e2b970", textTransform: "uppercase" }}>
                      {t("admin.aiReqRequested", "Requested")}
                    </div>
                    <div>{next.checkIn} → {next.checkOut} ({next.nights}N)</div>
                    <div>
                      {next.mealPlan} • {next.extraOption || "None"} • Rs. {Number(next.totalPrice || 0).toLocaleString()}
                      {" "}
                      <strong style={{ color: Number(req.priceDelta) >= 0 ? "#4ade80" : "#fbbf24" }}>
                        ({Number(req.priceDelta) >= 0 ? "+" : ""}Rs. {Number(req.priceDelta || 0).toLocaleString()})
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {req.guestReason && (
                <div style={{ fontSize: "0.78rem", color: "#d1d5db", marginBottom: "8px" }}>
                  <strong>{t("admin.aiReqReason", "Guest Note:")}</strong> {req.guestReason}
                </div>
              )}

              {isFullAdmin ? (
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    type="text"
                    value={notes[req.id] || ""}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                    placeholder={t("admin.aiReqAdminNotePlaceholder", "Optional admin note...")}
                    className="admin-input"
                    style={{ flex: "1 1 180px", padding: "6px 10px", fontSize: "0.78rem", borderRadius: "7px" }}
                  />
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleAction(req.id, "approve")}
                    style={{
                      background: isCancel ? "rgba(239,68,68,0.22)" : "rgba(34,197,94,0.22)",
                      border: `1px solid ${isCancel ? "rgba(248,113,113,0.55)" : "rgba(74,222,128,0.55)"}`,
                      color: isCancel ? "#fca5a5" : "#4ade80",
                      borderRadius: "8px",
                      padding: "6px 12px",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                    }}
                  >
                    <CheckCircle2 size={14} />
                    <span>
                      {isCancel
                        ? t("admin.aiReqApproveCancel", "Approve Cancellation")
                        : isUncancel
                        ? t("admin.aiReqApproveUncancel", "Approve & Restore (Pending)")
                        : t("admin.aiReqApproveApply", "Approve & Apply")}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleAction(req.id, "reject")}
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid var(--border-glass)",
                      color: "#e5e7eb",
                      borderRadius: "8px",
                      padding: "6px 12px",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                    }}
                  >
                    <XCircle size={14} />
                    <span>{t("admin.aiReqReject", "Reject")}</span>
                  </button>
                </div>
              ) : (
                <div style={{ fontSize: "0.75rem", color: "#93c5fd" }}>
                  {t("admin.aiReqViewOnly", "View only — admin_prr approval required to apply or reject.")}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
