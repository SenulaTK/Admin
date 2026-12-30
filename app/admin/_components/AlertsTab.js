"use client";

import { Ban, Bell, Check, Clock, Compass, Download, ExternalLink, Eye, MessageCircle, RefreshCw, Send, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { syncAlertNoteText, syncAlertPriceText } from "../../utils/discounts";
import { isCancelledStatus } from "../../utils/adminOperations";
import AiChangeRequestsPanel from "./AiChangeRequestsPanel";

export default function AlertsTab({
  activeTab,
  allReservations,
  bookedData,
  bookingSearch,
  confirmedNotifIds,
  deviceActionBusyId,
  deviceActionFeedback,
  fetchNotifications,
  filteredNotifications,
  getActivePass,
  getStayDatesArray,
  handleBookingStatusChange,
  handleDeviceRequestAction,
  handleToggleDevicePush,
  isFullAdmin,
  isSendingTestNotif,
  lastSyncedAt,
  loadingNotifs,
  markAllNotifsSeen,
  markNotifSeen,
  notifications,
  onBookingMutated,
  openConfirmationModal,
  openGuestGuideModal,
  parseBookingDetails,
  pushBusy = false,
  pushSubscribed = false,
  pushSupported = false,
  reservationByIdMap,
  seenNotifSet,
  sendTestAndroidNotification,
  setConfirmAlertRoomsDraft,
  setConfirmedNotifIds,
  setNotifSuccessMsg,
  setPendingConfirmNotification,
  setPendingDeleteNotification,
  t,
  testNotifResult,
  unreadNotifCount,
}) {
  return (activeTab === "alerts" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                {/* Pending Guest AI Change & Cancellation Requests (Human-in-the-Loop) */}
                <AiChangeRequestsPanel
                  getActivePass={getActivePass}
                  isFullAdmin={isFullAdmin}
                  onBookingMutated={onBookingMutated}
                  t={t}
                />

                {/* Android App & Push Notification Setup Banner */}
                <div
                  className="glass-panel"
                  style={{
                    padding: "1.75rem 2rem",
                    borderRadius: "20px",
                    border: "1px solid var(--border-gold)",
                    background: "linear-gradient(135deg, rgba(223, 183, 108, 0.09) 0%, rgba(31, 71, 46, 0.22) 100%)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      flexWrap: "wrap",
                      gap: "1.5rem",
                    }}
                  >
                    <div style={{ maxWidth: "620px" }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "0.8rem" }}>
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "8px",
                            background: "rgba(34, 197, 94, 0.15)",
                            border: "1px solid rgba(34, 197, 94, 0.3)",
                            borderRadius: "999px",
                            padding: "4px 12px",
                            color: "#4ade80",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                          }}
                        >
                          <Smartphone size={13} />
                          <span>{t("admin.apkBadge", "Dedicated Android App • Directly Connected to Website")}</span>
                        </div>
                        {pushSubscribed && (
                          <div
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              background: "rgba(56, 189, 248, 0.16)",
                              border: "1px solid rgba(56, 189, 248, 0.4)",
                              borderRadius: "999px",
                              padding: "4px 12px",
                              color: "#7dd3fc",
                              fontSize: "0.78rem",
                              fontWeight: 700,
                            }}
                          >
                            <Bell size={13} />
                            <span>{t("admin.pushSubscribedBadge", "This Device Subscribed to Instant Push")}</span>
                          </div>
                        )}
                      </div>
                      <h3 style={{ fontSize: "1.3rem", color: "#fff", margin: "0 0 8px 0" }}>
                        {t("admin.apkTitle", "📲 Your Property Admin Phone Alerts")}
                      </h3>
                      <p style={{ color: "var(--color-text-muted)", fontSize: "0.88rem", lineHeight: 1.6, margin: 0 }}>
                        {t("admin.apkDesc", "Receive instant urgent booking alerts on Android & iPhone. Tap \"Enable Push Alerts on This Phone\" below (on iPhone, first tap Share → Add to Home Screen), or install the dedicated Android APK.")}
                      </p>
                      <div style={{ marginTop: "0.9rem", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px", fontSize: "0.82rem", color: "#e2b970" }}>
                        <span>{t("admin.apkSsl", "🔒 Connection: Direct SSL to property.river.resort API")}</span>
                        <span>{t("admin.apkPwa", "📱 Web App (PWA): Works on Android Chrome & iOS Home Screen")}</span>
                      </div>
                      {testNotifResult && (
                        <div
                          style={{
                            marginTop: "10px",
                            padding: "8px 14px",
                            borderRadius: "8px",
                            fontSize: "0.82rem",
                            fontWeight: 500,
                            background: testNotifResult.ok ? "rgba(34, 197, 94, 0.2)" : "rgba(239, 68, 68, 0.2)",
                            border: testNotifResult.ok ? "1px solid rgba(34, 197, 94, 0.4)" : "1px solid rgba(239, 68, 68, 0.4)",
                            color: testNotifResult.ok ? "#4ade80" : "#f87171",
                            display: "inline-block",
                          }}
                        >
                          {testNotifResult.msg}
                        </div>
                      )}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "10px", minWidth: "235px" }}>
                      {handleToggleDevicePush && (
                        <button
                          type="button"
                          onClick={handleToggleDevicePush}
                          disabled={pushBusy}
                          className={pushSubscribed ? undefined : "btn-gold"}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "8px",
                            padding: "0.85rem 1.3rem",
                            fontSize: "0.88rem",
                            borderRadius: "10px",
                            fontWeight: 700,
                            cursor: pushBusy ? "wait" : "pointer",
                            ...(pushSubscribed
                              ? {
                                  background: "rgba(34, 197, 94, 0.16)",
                                  border: "1px solid rgba(34, 197, 94, 0.45)",
                                  color: "#4ade80",
                                }
                              : {}),
                          }}
                        >
                          <Bell size={16} />
                          <span>
                            {pushBusy
                              ? t("admin.updatingBtn", "Updating...")
                              : pushSubscribed
                              ? t("admin.pushActiveBtn", "✓ Push Alerts Active (Tap to Mute)")
                              : pushSupported
                              ? t("admin.enablePushPhoneBtn", "Enable Push Alerts on This Phone")
                              : t("admin.enableBrowserAlertsBtn", "Enable Browser Alerts")}
                          </span>
                        </button>
                      )}

                      <a
                        href="/downloads/Property-Resort-Admin.apk"
                        download="Property-Resort-Admin.apk"
                        className="btn-lux"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "8px",
                          padding: "0.8rem 1.3rem",
                          fontSize: "0.88rem",
                          textDecoration: "none",
                          fontWeight: 600,
                        }}
                      >
                        <Download size={16} />
                        <span>{t("admin.downloadApk", "Download Android APK")}</span>
                      </a>

                      {isFullAdmin && (
                        <button
                          type="button"
                          onClick={sendTestAndroidNotification}
                          disabled={isSendingTestNotif}
                          style={{
                            background: "rgba(255, 255, 255, 0.08)",
                            border: "1px solid var(--border-gold)",
                            color: "var(--color-gold)",
                            borderRadius: "10px",
                            padding: "0.75rem 1.2rem",
                            fontSize: "0.85rem",
                            fontWeight: 600,
                            cursor: isSendingTestNotif ? "not-allowed" : "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "8px",
                            transition: "all 0.2s ease",
                          }}
                        >
                          <Bell size={14} className={isSendingTestNotif ? "animate-spin" : ""} />
                          <span>{isSendingTestNotif ? t("admin.sending", "Sending...") : t("admin.testAndroidNotif", "Send Test Phone Notification")}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  id="live-push-alerts-feed"
                  className="glass-panel"
                  style={{
                    padding: "2rem",
                    borderRadius: "20px",
                    border: "1px solid var(--border-gold)",
                    position: "relative",
                  }}
                >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "1.4rem",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <div>
                  <h3
                    style={{
                      fontSize: "1.25rem",
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      margin: 0,
                    }}
                  >
                    <Bell size={20} color="var(--color-gold)" />
                    <span>{t("admin.liveFeedTitle", "Live Push Notifications Feed")} ({bookingSearch.trim() ? `${filteredNotifications.length} / ${notifications.length}` : notifications.length})</span>
                    {unreadNotifCount > 0 && <span className="notif-badge">{unreadNotifCount} {t("admin.newWord", "new")}</span>}
                  </h3>
                  <p style={{ color: "var(--color-text-muted)", fontSize: "0.82rem", margin: "4px 0 0 0", display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                    <span className="live-dot" /> {t("admin.liveAutoRefresh", "Live • auto-refreshing every 20s")}
                    {lastSyncedAt && <> • {t("admin.lastSynced", "last synced")} {lastSyncedAt.toLocaleTimeString()}</>}
                  </p>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {unreadNotifCount > 0 && (
                    <button id="notifs-mark-all-read" type="button" className="admin-pill-btn" onClick={markAllNotifsSeen}>
                      <Check size={13} /> {t("admin.markAllRead", "Mark all read")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={fetchNotifications}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--color-gold)",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      fontSize: "0.82rem",
                    }}
                  >
                    <RefreshCw size={13} className={loadingNotifs ? "animate-spin" : ""} />
                    <span>{t("admin.refreshAlerts", "Refresh Alerts")}</span>
                  </button>
                </div>
              </div>

              {loadingNotifs && notifications.length === 0 ? (
                <div style={{ textAlign: "center", padding: "2rem", color: "var(--color-text-muted)" }}>
                  {t("admin.loadingNotifs", "Loading booking notifications...")}
                </div>
              ) : filteredNotifications.length === 0 ? (
                <div
                  style={{
                    textAlign: "center",
                    padding: "2.5rem 1rem",
                    background: "rgba(0,0,0,0.2)",
                    borderRadius: "14px",
                    border: "1px dashed rgba(255,255,255,0.1)",
                  }}
                >
                  <Bell size={32} style={{ color: "rgba(255,255,255,0.2)", marginBottom: "8px" }} />
                  <p style={{ color: "var(--color-text-muted)", fontSize: "0.92rem", margin: 0 }}>
                    {bookingSearch.trim()
                      ? `No alerts match "${bookingSearch}".`
                      : t("admin.noActiveNotifs", "No active push notifications right now.")}
                  </p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {filteredNotifications.map((notif) => {
                    const timeStr = notif.time ? new Date(notif.time * 1000).toLocaleString() : "Recent";
                    const isUrgent = notif.priority === 5;
                    const isDeviceRequest =
                      (Array.isArray(notif.tags) && notif.tags.includes("device_request")) ||
                      (Array.isArray(notif.actions) && notif.actions.some((a) => a && a.type === "device_request"));
                    if (!isFullAdmin && isDeviceRequest) return null;
                    const isTestAlert =
                      notif.type === "test_alert" ||
                      notif.rawPayload?.type === "test_alert" ||
                      String(notif.id || "").startsWith("test_notif_") ||
                      (Array.isArray(notif.tags) && notif.tags.includes("test_alert")) ||
                      /\b(Admin|Android)?\s*Test Alert\b/i.test(String(notif.title || ""));
                    const isNonBookingAlert = isDeviceRequest || isTestAlert;
                    const parsed = isNonBookingAlert ? null : parseBookingDetails(notif.message);
                    const liveBooking = !isNonBookingAlert
                      ? (parsed?.ref && reservationByIdMap.get(String(parsed.ref).toLowerCase())) ||
                        (notif.bookingId && reservationByIdMap.get(String(notif.bookingId).toLowerCase())) ||
                        (notif.id && reservationByIdMap.get(String(notif.id).toLowerCase())) ||
                        null
                      : null;
                    const liveTotal = liveBooking && liveBooking.pricing && liveBooking.pricing.totalPrice != null
                      ? Number(liveBooking.pricing.totalPrice) : null;
                    const syncPrice = (txt) => syncAlertPriceText(txt, liveTotal);
                    const liveNote = liveBooking ? String(liveBooking.package?.specialRequests || "").trim() : null;
                    const syncNote = (txt) => syncAlertNoteText(txt, liveNote);
                    const liveStatus = liveBooking ? String(liveBooking.status || "pending").toLowerCase() : null;
                    const fallbackStatus = String(notif.status || notif.rawPayload?.status || "").toLowerCase();
                    const isCancelled =
                      !isNonBookingAlert &&
                      (liveBooking
                        ? isCancelledStatus(liveStatus)
                        : isCancelledStatus(fallbackStatus) || Boolean(notif.cancelled || notif.canceled));
                    const isCompleted =
                      !isNonBookingAlert &&
                      !isCancelled &&
                      (liveBooking ? liveStatus === "completed" : fallbackStatus === "completed");
                    const isConfirmed =
                      !isNonBookingAlert &&
                      !isCancelled &&
                      (liveBooking
                        ? liveStatus === "confirmed" || liveStatus === "completed"
                        : Boolean(notif.isConfirmed || confirmedNotifIds.includes(notif.id)));
                    const isPending = !isNonBookingAlert && !isCancelled && !isConfirmed && !isCompleted;

                    const stayNights =
                      parsed && parsed.checkIn && parsed.checkOut
                        ? getStayDatesArray(parsed.checkIn, parsed.checkOut)
                        : [];
                    const allNightsFullyBooked =
                      stayNights.length > 0 && stayNights.every((d) => (bookedData[d] || []).length >= 6);
                    const isUnread = !seenNotifSet.has(notif.id);

                    return (
                      <div
                        key={notif.id}
                        className={`admin-virtual-card ${isUnread ? "notif-unread" : ""}`}
                        onClick={() => isUnread && markNotifSeen(notif.id)}
                        style={{
                          background: isDeviceRequest
                            ? "linear-gradient(135deg, rgba(239, 68, 68, 0.14) 0%, rgba(6, 18, 11, 0.85) 100%)"
                            : isTestAlert
                            ? "linear-gradient(135deg, rgba(56, 189, 248, 0.12) 0%, rgba(6, 18, 11, 0.85) 100%)"
                            : isCancelled
                            ? "linear-gradient(135deg, rgba(239, 68, 68, 0.08) 0%, rgba(6, 18, 11, 0.85) 100%)"
                            : isCompleted
                            ? "linear-gradient(135deg, rgba(56, 189, 248, 0.1) 0%, rgba(6, 18, 11, 0.85) 100%)"
                            : isConfirmed
                            ? "linear-gradient(135deg, rgba(34, 197, 94, 0.12) 0%, rgba(6, 18, 11, 0.85) 100%)"
                            : isUrgent
                            ? "linear-gradient(135deg, rgba(226, 185, 112, 0.1) 0%, rgba(6, 18, 11, 0.7) 100%)"
                            : "rgba(255,255,255,0.03)",
                          border: isDeviceRequest
                            ? "1px solid rgba(239, 68, 68, 0.45)"
                            : isTestAlert
                            ? "1px solid rgba(56, 189, 248, 0.4)"
                            : isCancelled
                            ? "1px solid rgba(239, 68, 68, 0.35)"
                            : isCompleted
                            ? "1px solid rgba(56, 189, 248, 0.35)"
                            : isConfirmed
                            ? "1px solid rgba(34, 197, 94, 0.45)"
                            : isUrgent
                            ? "1px solid rgba(226, 185, 112, 0.3)"
                            : "1px solid rgba(255,255,255,0.08)",
                          borderRadius: "14px",
                          padding: "16px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "10px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            flexWrap: "wrap",
                            gap: "8px",
                          }}
                        >
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              {isUnread && <span className="notif-new-tag">{t("admin.newWord", "NEW")}</span>}
                              <span
                                style={{
                                  fontSize: "0.72rem",
                                  fontWeight: 700,
                                  textTransform: "uppercase",
                                  padding: "2px 8px",
                                  borderRadius: "6px",
                                  background: isDeviceRequest || isCancelled
                                    ? "rgba(239, 68, 68, 0.22)"
                                    : isTestAlert || isCompleted
                                    ? "rgba(56, 189, 248, 0.2)"
                                    : isConfirmed
                                    ? "rgba(34, 197, 94, 0.25)"
                                    : "rgba(226, 185, 112, 0.2)",
                                  color:
                                    isDeviceRequest || isCancelled
                                      ? "#fca5a5"
                                      : isTestAlert || isCompleted
                                      ? "#7dd3fc"
                                      : isConfirmed
                                      ? "#4ade80"
                                      : "var(--color-gold)",
                                  letterSpacing: "0.05em",
                                }}
                              >
                                {isDeviceRequest
                                  ? "🔐 Device Login Request"
                                  : isTestAlert
                                  ? "🔔 Test Notification"
                                  : isCancelled
                                  ? "✕ Cancelled"
                                  : isCompleted
                                  ? t("admin.statusCompleted", "✓ Completed")
                                  : isConfirmed
                                  ? t("admin.cloudConfirmed", "✓ Cloud Confirmed")
                                  : t("admin.newBookingAlert", "New Booking Alert")}
                              </span>

                              {allNightsFullyBooked && (
                                <span
                                  style={{
                                    fontSize: "0.72rem",
                                    fontWeight: 700,
                                    textTransform: "uppercase",
                                    padding: "2px 8px",
                                    borderRadius: "6px",
                                    background: "rgba(239, 68, 68, 0.25)",
                                    color: "#fca5a5",
                                    border: "1px solid rgba(239, 68, 68, 0.4)",
                                  }}
                                >
                                  {t("admin.roomsFullLocked", "🔒 6 Rooms Full (Dates Locked)")}
                                </span>
                              )}

                              <span style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                                {timeStr}
                              </span>
                            </div>
                            <h4 style={{ fontSize: "1.05rem", color: "#fff", margin: "6px 0 0 0", fontWeight: 600 }}>
                              {syncPrice(notif.title) || t("admin.newBookingAlert", "Booking Alert")}
                            </h4>
                          </div>

                          {isFullAdmin && isDeviceRequest && (
                            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                <button
                                  type="button"
                                  disabled={deviceActionBusyId === notif.id}
                                  onClick={() => handleDeviceRequestAction(notif, "allow_full")}
                                  style={{
                                    background: "rgba(34, 197, 94, 0.2)",
                                    border: "1px solid rgba(34, 197, 94, 0.5)",
                                    color: "#4ade80",
                                    borderRadius: "8px",
                                    padding: "6px 12px",
                                    fontSize: "0.78rem",
                                    fontWeight: 700,
                                    cursor: deviceActionBusyId === notif.id ? "wait" : "pointer",
                                    opacity: deviceActionBusyId === notif.id ? 0.65 : 1,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                  }}
                                >
                                  <ShieldCheck size={13} />
                                  <span>{t("admin.allowAdminBtn", "Allow Admin (admin_prr)")}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={deviceActionBusyId === notif.id}
                                  onClick={() => handleDeviceRequestAction(notif, "allow_viewer")}
                                  style={{
                                    background: "rgba(56, 189, 248, 0.18)",
                                    border: "1px solid rgba(56, 189, 248, 0.5)",
                                    color: "#7dd3fc",
                                    borderRadius: "8px",
                                    padding: "6px 12px",
                                    fontSize: "0.78rem",
                                    fontWeight: 700,
                                    cursor: deviceActionBusyId === notif.id ? "wait" : "pointer",
                                    opacity: deviceActionBusyId === notif.id ? 0.65 : 1,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                  }}
                                >
                                  <Eye size={13} />
                                  <span>{t("admin.allowViewerBtn", "Allow Viewer (viewer_prr)")}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={deviceActionBusyId === notif.id}
                                  onClick={() => handleDeviceRequestAction(notif, "allow_visitor")}
                                  style={{
                                    background: "rgba(168, 85, 247, 0.18)",
                                    border: "1px solid rgba(168, 85, 247, 0.5)",
                                    color: "#d8b4fe",
                                    borderRadius: "8px",
                                    padding: "6px 12px",
                                    fontSize: "0.78rem",
                                    fontWeight: 700,
                                    cursor: deviceActionBusyId === notif.id ? "wait" : "pointer",
                                    opacity: deviceActionBusyId === notif.id ? 0.65 : 1,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                  }}
                                >
                                  <Eye size={13} />
                                  <span>{t("admin.allowVisitorBtn", "Allow Visitor (Censored)")}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={deviceActionBusyId === notif.id}
                                  onClick={() => handleDeviceRequestAction(notif, "block")}
                                  style={{
                                    background: "rgba(239, 68, 68, 0.18)",
                                    border: "1px solid rgba(239, 68, 68, 0.5)",
                                    color: "#fca5a5",
                                    borderRadius: "8px",
                                    padding: "6px 12px",
                                    fontSize: "0.78rem",
                                    fontWeight: 700,
                                    cursor: deviceActionBusyId === notif.id ? "wait" : "pointer",
                                    opacity: deviceActionBusyId === notif.id ? 0.65 : 1,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                  }}
                                >
                                  <Ban size={13} />
                                  <span>{t("admin.blockDeviceBtn", "Block Device")}</span>
                                </button>
                              </div>
                              {deviceActionFeedback[notif.id] && (
                                <span
                                  style={{
                                    fontSize: "0.76rem",
                                    fontWeight: 600,
                                    color: deviceActionFeedback[notif.id].ok ? "#86efac" : "#fca5a5",
                                  }}
                                >
                                  {deviceActionFeedback[notif.id].text}
                                </span>
                              )}
                            </div>
                          )}

                          {isFullAdmin && !isDeviceRequest && (
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              {!isTestAlert && (
                                <>
                                  {/* 3-Way Status Switch for Alert */}
                                  <div
                                style={{
                                  display: "inline-flex",
                                  background: "rgba(0,0,0,0.5)",
                                  border: "1px solid var(--border-glass)",
                                  borderRadius: "10px",
                                  padding: "3px",
                                  gap: "3px",
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const match = allReservations.find((r) => r.id === (parsed?.ref || notif.id));
                                    if (match) {
                                      await handleBookingStatusChange(match, "pending", false);
                                    } else {
                                      const activePass = getActivePass();
                                      await fetch("/api/book", {
                                        method: "PATCH",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          notifId: notif.id,
                                          bookingId: parsed?.ref || notif.id,
                                          status: "pending",
                                          passcode: activePass,
                                        }),
                                      });
                                      setConfirmedNotifIds((prev) => prev.filter((id) => id !== notif.id && id !== parsed?.ref));
                                      setNotifSuccessMsg(`✓ Alert marked as Pending.`);
                                      setTimeout(() => setNotifSuccessMsg(""), 5000);
                                    }
                                  }}
                                  title="Mark as Pending (Holds cabana on calendar)"
                                  style={{
                                    background: isPending ? "rgba(226, 185, 112, 0.28)" : "transparent",
                                    border: isPending ? "1px solid var(--color-gold)" : "1px solid transparent",
                                    color: isPending ? "var(--color-gold)" : "var(--color-text-muted)",
                                    fontWeight: isPending ? 700 : 500,
                                    borderRadius: "7px",
                                    padding: "5px 10px",
                                    fontSize: "0.76rem",
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    transition: "all 0.15s ease",
                                  }}
                                >
                                  <Clock size={12} />
                                  <span>{t("admin.statusPending", "Pending")}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    const initRms =
                                      Array.isArray(parsed?.bookedRooms) && parsed.bookedRooms.length > 0
                                        ? parsed.bookedRooms.map(Number)
                                        : [1];
                                    setConfirmAlertRoomsDraft(initRms);
                                    setPendingConfirmNotification(notif);
                                  }}
                                  title="Confirm reservation and allocate cabanas"
                                  style={{
                                    background: isCompleted
                                      ? "rgba(56, 189, 248, 0.24)"
                                      : isConfirmed
                                      ? "rgba(34, 197, 94, 0.28)"
                                      : "transparent",
                                    border: isCompleted
                                      ? "1px solid rgba(56, 189, 248, 0.6)"
                                      : isConfirmed
                                      ? "1px solid #22c55e"
                                      : "1px solid transparent",
                                    color: isCompleted
                                      ? "#7dd3fc"
                                      : isConfirmed
                                      ? "#4ade80"
                                      : "var(--color-text-muted)",
                                    fontWeight: isConfirmed || isCompleted ? 700 : 500,
                                    borderRadius: "7px",
                                    padding: "5px 10px",
                                    fontSize: "0.76rem",
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    transition: "all 0.15s ease",
                                  }}
                                >
                                  <Check size={12} />
                                  <span>
                                    {isCompleted
                                      ? t("admin.completedCheck", "Completed ✓")
                                      : isConfirmed
                                      ? t("admin.confirmedCheck", "Confirmed ✓")
                                      : t("admin.confirmBtn", "Confirm")}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={async () => {
                                    const match = allReservations.find((r) => r.id === (parsed?.ref || notif.id));
                                    if (match) {
                                      await handleBookingStatusChange(match, "cancelled", false);
                                    } else {
                                      const activePass = getActivePass();
                                      await fetch("/api/book", {
                                        method: "PATCH",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          notifId: notif.id,
                                          bookingId: parsed?.ref || notif.id,
                                          status: "cancelled",
                                          passcode: activePass,
                                        }),
                                      });
                                      setConfirmedNotifIds((prev) => prev.filter((id) => id !== notif.id && id !== parsed?.ref));
                                      setNotifSuccessMsg(`✓ Alert marked as Cancelled & Cabanas freed.`);
                                      setTimeout(() => setNotifSuccessMsg(""), 5000);
                                    }
                                  }}
                                  title="Cancel booking and free cabanas on calendar"
                                  style={{
                                    background: isCancelled ? "rgba(239, 68, 68, 0.25)" : "transparent",
                                    border: isCancelled ? "1px solid rgba(239, 68, 68, 0.6)" : "1px solid transparent",
                                    color: isCancelled ? "#fca5a5" : "var(--color-text-muted)",
                                    fontWeight: isCancelled ? 700 : 500,
                                    borderRadius: "7px",
                                    padding: "5px 9px",
                                    fontSize: "0.76rem",
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    transition: "all 0.15s ease",
                                  }}
                                >
                                  <Ban size={12} />
                                  <span>{isCancelled ? t("admin.cancelledLabel", "Cancelled") : t("admin.cancelBtn", "Cancel")}</span>
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  const match = allReservations.find((r) => r.id === (parsed?.ref || notif.id)) || {
                                    id: parsed?.ref || notif.id,
                                    guest: { fullName: parsed?.guestName || "Guest", phone: parsed?.phone || "", email: "" },
                                    stay: { checkIn: parsed?.checkIn, checkOut: parsed?.checkOut, nights: stayNights.length || 1, totalPax: (parsed?.bookedRooms?.length || 1) * 2 },
                                    allocatedRooms: parsed?.bookedRooms || [1],
                                    pricing: { totalPrice: parsed?.totalPrice || 0 },
                                    package: { mealPlan: "BB" },
                                  };
                                  openConfirmationModal(match);
                                }}
                                style={{
                                  background: "rgba(37, 211, 102, 0.15)",
                                  border: "1px solid rgba(37, 211, 102, 0.4)",
                                  color: "#4ade80",
                                  borderRadius: "8px",
                                  padding: "6px 12px",
                                  fontSize: "0.8rem",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "5px",
                                }}
                                title="Send payment confirmation note to guest"
                              >
                                <Send size={13} />
                                <span>{t("admin.confirmationNoteBtn", "Confirmation Note")}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const match = allReservations.find((r) => r.id === (parsed?.ref || notif.id)) || {
                                    id: parsed?.ref || notif.id,
                                    guest: { fullName: parsed?.guestName || "Guest", phone: parsed?.phone || "", email: "" },
                                    stay: { checkIn: parsed?.checkIn, checkOut: parsed?.checkOut, nights: stayNights.length || 1, totalPax: (parsed?.bookedRooms?.length || 1) * 2 },
                                    allocatedRooms: parsed?.bookedRooms || [1],
                                    pricing: { totalPrice: parsed?.totalPrice || 0 },
                                    package: { mealPlan: "BB" },
                                  };
                                  openGuestGuideModal(match, "pre_stay_2_weeks");
                                }}
                                style={{
                                  background: "rgba(226, 185, 112, 0.15)",
                                  border: "1px solid rgba(226, 185, 112, 0.4)",
                                  color: "var(--color-gold)",
                                  borderRadius: "8px",
                                  padding: "6px 12px",
                                  fontSize: "0.8rem",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "5px",
                                }}
                                title="Send stay experience and activities guide to guest"
                              >
                                <Compass size={13} />
                                <span>{t("admin.stayGuideShort", "Stay Guide")}</span>
                              </button>
                                </>
                              )}

                              <button
                                type="button"
                                onClick={() => setPendingDeleteNotification(notif)}
                                style={{
                                  background: "rgba(239, 68, 68, 0.12)",
                                  border: "1px solid rgba(239, 68, 68, 0.3)",
                                  color: "#fca5a5",
                                  borderRadius: "8px",
                                  padding: "6px 12px",
                                  fontSize: "0.78rem",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "6px",
                                }}
                              >
                                <Trash2 size={13} />
                                <span>{t("admin.deleteBtn", "Delete")}</span>
                              </button>
                            </div>
                          )}
                        </div>

                        <div
                          style={{
                            background: "rgba(0,0,0,0.35)",
                            borderRadius: "10px",
                            padding: "12px",
                            fontSize: "0.85rem",
                            lineHeight: 1.55,
                            color: "rgba(255,255,255,0.9)",
                            whiteSpace: "pre-line",
                            fontFamily: "monospace",
                            border: "1px solid rgba(255,255,255,0.05)",
                          }}
                        >
                          {syncNote(syncPrice(notif.message))}
                        </div>

                        {isFullAdmin && notif.actions && notif.actions.length > 0 && (
                          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "2px" }}>
                            {notif.actions.map((act) => (
                              <a
                                key={act.id || act.label}
                                href={act.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "6px",
                                  background: act.label?.includes("WhatsApp")
                                    ? "rgba(37, 211, 102, 0.15)"
                                    : "rgba(255,255,255,0.06)",
                                  border: act.label?.includes("WhatsApp")
                                    ? "1px solid rgba(37, 211, 102, 0.4)"
                                    : "1px solid rgba(255,255,255,0.12)",
                                  color: act.label?.includes("WhatsApp") ? "#4ade80" : "#fff",
                                  padding: "6px 12px",
                                  borderRadius: "6px",
                                  fontSize: "0.78rem",
                                  textDecoration: "none",
                                  fontWeight: 500,
                                }}
                              >
                                {act.label?.includes("WhatsApp") ? <MessageCircle size={13} /> : <ExternalLink size={13} />}
                                <span>{act.label}</span>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            </div>
            )) || null;
}
