"use client";

import { useEffect, useState } from "react";
import { Check, Clock, Dices, Eye, Plus, RefreshCw, Settings, ShieldCheck, Smartphone, Star, Trash2 } from "lucide-react";
import { HOLIDAY_THEMES } from "../../utils/holidayThemes";
import PricingSettingsEditor from "./PricingSettingsEditor";

export default function SettingsTab({
  activeTab,
  addingDevice,
  authorizedDevicesList,
  clientDeviceId,
  creatingVisitor = false,
  fetchAuthorizedDevices,
  fetchSettings,
  fetchVisitorAccounts,
  handleAuthorizeNewDevice,
  handleCreateVisitorAccount,
  handleRevokeDevice,
  handleRevokeVisitorAccount,
  handleSaveSettings,
  handleSyncReviewsNow,
  handleToggleDeviceActive,
  handleUpdateDeviceRole,
  isFullAdmin,
  loadingDevices,
  loadingSettings,
  loadingVisitors = false,
  newDevId,
  newDevName,
  newDevUser,
  reviewsSyncInfo,
  savingSettings,
  setNewDevId,
  setNewDevName,
  setNewDevUser,
  setShowAddDeviceModal,
  setWebsiteSettings,
  settingsFeedback,
  showAddDeviceModal,
  syncingReviews,
  t,
  visitorAccounts = [],
  websiteSettings,
}) {
  const [visUser, setVisUser] = useState("");
  const [visPass, setVisPass] = useState("");
  const [visExpiryMins, setVisExpiryMins] = useState("1440");

  useEffect(() => {
    if (activeTab === "settings" && isFullAdmin && fetchVisitorAccounts) {
      fetchVisitorAccounts();
    }
  }, [activeTab, isFullAdmin]);

  const generateRandomVisitorCreds = () => {
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const pick = (n) =>
      Array.from({ length: n }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
    setVisUser(`visitor_${pick(4).toLowerCase()}`);
    setVisPass(`${pick(3)}#${pick(3).toLowerCase()}26!`);
  };

  return (activeTab === "settings" && (
            <div
              id="global-config-settings"
              className="glass-panel"
              style={{
                padding: "2rem",
                borderRadius: "20px",
                border: "1px solid var(--border-gold)",
                background: "linear-gradient(135deg, rgba(226, 185, 112, 0.06) 0%, rgba(6, 17, 12, 0.8) 100%)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                  marginBottom: "1.2rem",
                }}
              >
                <div>
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      background: "rgba(226, 185, 112, 0.15)",
                      border: "1px solid var(--border-gold)",
                      borderRadius: "999px",
                      padding: "3px 10px",
                      color: "var(--color-gold)",
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      marginBottom: "6px",
                    }}
                  >
                    <span>{t("admin.settingsBadge", "Vercel Global Config Database • Edge Replicated")}</span>
                  </div>
                  <h3 style={{ fontSize: "1.25rem", color: "#fff", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                    <Settings size={20} color="var(--color-gold)" />
                    <span>{t("admin.settingsTitle", "Website & Dynamic Resort Settings")}</span>
                  </h3>
                  <p style={{ color: "var(--color-text-muted)", fontSize: "0.82rem", margin: "4px 0 0 0" }}>
                    {t("admin.settingsDesc", "Manage live resort contact details, meal pricing rates, and public announcement banners stored directly in Vercel Global Config.")}
                  </p>
                </div>

                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={fetchSettings}
                    disabled={loadingSettings}
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid var(--border-glass)",
                      color: "#fff",
                      borderRadius: "8px",
                      padding: "7px 14px",
                      fontSize: "0.8rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <RefreshCw size={13} className={loadingSettings ? "animate-spin" : ""} />
                    <span>{loadingSettings ? t("admin.syncing", "Syncing...") : t("admin.reloadDb", "Reload From Database")}</span>
                  </button>
                </div>
              </div>

              {settingsFeedback && (
                <div
                  style={{
                    padding: "10px 16px",
                    borderRadius: "10px",
                    background: settingsFeedback.includes("Error") ? "rgba(239, 68, 68, 0.2)" : "rgba(34, 197, 94, 0.2)",
                    border: settingsFeedback.includes("Error") ? "1px solid rgba(239, 68, 68, 0.4)" : "1px solid rgba(34, 197, 94, 0.4)",
                    color: settingsFeedback.includes("Error") ? "#fca5a5" : "#86efac",
                    fontSize: "0.85rem",
                    marginBottom: "1.2rem",
                  }}
                >
                  {settingsFeedback}
                </div>
              )}

              {websiteSettings ? (
                <form onSubmit={handleSaveSettings} style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                  {/* Cabana Rates & Meal Plan Pricing Matrix */}
                  <PricingSettingsEditor
                    pricing={websiteSettings.pricing}
                    isFullAdmin={isFullAdmin}
                    onChangePricing={(nextPricing) =>
                      setWebsiteSettings((prev) => ({
                        ...prev,
                        pricing: nextPricing,
                      }))
                    }
                  />

                  {/* Holiday Theme Presets */}
                  <div
                    style={{
                      background: "rgba(0,0,0,0.3)",
                      borderRadius: "14px",
                      padding: "16px",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
                      <div>
                        <strong style={{ color: "var(--color-gold)", fontSize: "0.95rem", display: "block" }}>
                          🎉 {t("admin.seasonalThemePresetsTitle", "Seasonal & Sri Lankan Holiday Theme Presets")}
                        </strong>
                        <span style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                          {t("admin.seasonalThemePresetsSub", "Select a holiday preset to decorate the public homepage, then click Save Settings.")}
                        </span>
                      </div>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          padding: "4px 10px",
                          borderRadius: "999px",
                          background: "rgba(216, 174, 99, 0.16)",
                          border: "1px solid rgba(216, 174, 99, 0.4)",
                          color: "var(--color-gold)",
                        }}
                      >
                        {t("admin.activeLabel", "Active:")} {HOLIDAY_THEMES.find((item) => item.id === (websiteSettings.holidayTheme || "christmas"))?.label || "Christmas"}
                      </span>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(195px, 1fr))",
                        gap: "10px",
                      }}
                    >
                      {HOLIDAY_THEMES.map((preset) => {
                        const isSelected = (websiteSettings.holidayTheme || "christmas") === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={!isFullAdmin}
                            onClick={() =>
                              setWebsiteSettings((prev) => ({
                                ...prev,
                                holidayTheme: preset.id,
                              }))
                            }
                            style={{
                              textAlign: "left",
                              padding: "12px",
                              borderRadius: "12px",
                              border: isSelected ? "1.5px solid var(--color-gold)" : "1px solid rgba(255,255,255,0.09)",
                              background: isSelected ? "rgba(216, 174, 99, 0.14)" : "rgba(255,255,255,0.03)",
                              color: "#fff",
                              cursor: isFullAdmin ? "pointer" : "not-allowed",
                              display: "flex",
                              flexDirection: "column",
                              gap: "4px",
                              transition: "all 0.2s ease",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                              <span style={{ fontSize: "1.2rem" }}>{preset.emoji}</span>
                              {isSelected && (
                                <span style={{ fontSize: "0.65rem", fontWeight: 700, color: "var(--color-gold)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                                  Selected
                                </span>
                              )}
                            </div>
                            <strong style={{ fontSize: "0.86rem", color: isSelected ? "var(--color-gold)" : "#f8fafc" }}>
                              {preset.label}
                            </strong>
                            <span style={{ fontSize: "0.73rem", color: "var(--color-text-muted)", lineHeight: 1.35 }}>
                              {preset.description}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Announcement Banner */}
                  <div
                    style={{
                      background: "rgba(0,0,0,0.3)",
                      borderRadius: "14px",
                      padding: "16px",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                      <strong style={{ color: "var(--color-gold)", fontSize: "0.95rem" }}>{t("admin.topBannerNotice", "📢 Top Banner Notice")}</strong>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", cursor: isFullAdmin ? "pointer" : "not-allowed", fontSize: "0.85rem", color: "#fff" }}>
                        <input
                          type="checkbox"
                          disabled={!isFullAdmin}
                          checked={Boolean(websiteSettings.announcement?.enabled)}
                          onChange={(e) =>
                            setWebsiteSettings((prev) => ({
                              ...prev,
                              announcement: {
                                ...(prev.announcement || {}),
                                enabled: e.target.checked,
                              },
                            }))
                          }
                        />
                        <span>{t("admin.enableBanner", "Enable Public Notice Banner")}</span>
                      </label>
                    </div>
                    <input
                      type="text"
                      disabled={!isFullAdmin}
                      placeholder="e.g. Special Holiday Offer: 15% discount on 2+ nights stays! Call us now."
                      className="admin-input"
                      value={websiteSettings.announcement?.text || ""}
                      onChange={(e) =>
                        setWebsiteSettings((prev) => ({
                          ...prev,
                          announcement: {
                            ...(prev.announcement || {}),
                            text: e.target.value,
                          },
                        }))
                      }
                      style={{ width: "100%", padding: "10px 14px", fontSize: "0.88rem" }}
                    />
                  </div>

                  {/* Contact Information */}
                  <div
                    style={{
                      background: "rgba(0,0,0,0.3)",
                      borderRadius: "14px",
                      padding: "16px",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <strong style={{ color: "var(--color-gold)", fontSize: "0.95rem", display: "block", marginBottom: "12px" }}>
                      {t("admin.contactChannels", "📞 Resort Contact & Dispatch Channels")}
                    </strong>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "12px" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                          {t("admin.whatsappNumLabel", "WhatsApp Number (International without +)")}
                        </label>
                        <input
                          type="text"
                          disabled={!isFullAdmin}
                          className="admin-input"
                          value={websiteSettings.contact?.whatsappNumber || ""}
                          onChange={(e) =>
                            setWebsiteSettings((prev) => ({
                              ...prev,
                              contact: { ...(prev.contact || {}), whatsappNumber: e.target.value },
                            }))
                          }
                          style={{ width: "100%", padding: "8px 12px", fontSize: "0.85rem" }}
                        />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                          {t("admin.displayPhoneLabel", "Display Phone (Public Website)")}
                        </label>
                        <input
                          type="text"
                          disabled={!isFullAdmin}
                          className="admin-input"
                          value={websiteSettings.contact?.displayPhone || ""}
                          onChange={(e) =>
                            setWebsiteSettings((prev) => ({
                              ...prev,
                              contact: { ...(prev.contact || {}), displayPhone: e.target.value },
                            }))
                          }
                          style={{ width: "100%", padding: "8px 12px", fontSize: "0.85rem" }}
                        />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: "4px" }}>
                          {t("admin.inquiryEmailLabel", "Inquiry / Confirmation Email")}
                        </label>
                        <input
                          type="email"
                          disabled={!isFullAdmin}
                          className="admin-input"
                          value={websiteSettings.contact?.email || ""}
                          onChange={(e) =>
                            setWebsiteSettings((prev) => ({
                              ...prev,
                              contact: { ...(prev.contact || {}), email: e.target.value },
                            }))
                          }
                          style={{ width: "100%", padding: "8px 12px", fontSize: "0.85rem" }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Action buttons */}
                  {isFullAdmin ? (
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="btn-gold"
                        style={{
                          padding: "10px 24px",
                          fontSize: "0.9rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "8px",
                          cursor: savingSettings ? "not-allowed" : "pointer",
                          opacity: savingSettings ? 0.7 : 1,
                        }}
                      >
                        <Check size={16} />
                        <span>{savingSettings ? t("admin.syncing", "Syncing...") : t("admin.saveConfigBtn", "Save Config to Vercel Database")}</span>
                      </button>
                    </div>
                  ) : (
                    <div style={{ fontSize: "0.82rem", color: "var(--color-text-muted)", fontStyle: "italic", textAlign: "right" }}>
                      🔒 {t("admin.viewOnlyActive", "View Only Mode Active:")}
                    </div>
                  )}
                </form>
              ) : (
                <div style={{ color: "var(--color-text-muted)", fontSize: "0.85rem", textAlign: "center", padding: "20px" }}>
                  {loadingSettings ? t("admin.syncing", "Syncing...") : t("admin.reloadDb", "Reload From Database")}
                </div>
              )}

              {/* MONTHLY 5-STAR GOOGLE REVIEWS AUTO-SYNC PANEL */}
              {isFullAdmin && (
                <div
                  style={{
                    marginTop: "2.4rem",
                    paddingTop: "2rem",
                    borderTop: "1px solid rgba(226, 185, 112, 0.25)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "12px",
                      padding: "16px 20px",
                      borderRadius: "14px",
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(226, 185, 112, 0.2)",
                    }}
                  >
                    <div>
                      <h4
                        style={{
                          fontSize: "1.05rem",
                          color: "var(--color-gold)",
                          marginBottom: "4px",
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <Star size={17} />
                        <span>{t("admin.reviewsSyncTitle", "Monthly 5-Star Google Reviews Auto-Sync")}</span>
                      </h4>
                      <p style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", margin: 0 }}>
                        {reviewsSyncInfo?.lastSyncedAt
                          ? `${t("admin.lastSynced", "last synced")}: ${new Date(reviewsSyncInfo.lastSyncedAt).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })} (${reviewsSyncInfo.items?.length || 0}).`
                          : `${reviewsSyncInfo?.items?.length ?? 9} ★`}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleSyncReviewsNow}
                      disabled={syncingReviews}
                      className="admin-pill-btn"
                    >
                      <RefreshCw size={13} className={syncingReviews ? "animate-spin" : ""} />
                      <span>{syncingReviews ? t("admin.syncing", "Syncing...") : t("admin.syncReviewsBtn", "Sync 5-Star Reviews Now")}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* AUTHORIZED MANAGER DEVICES PANEL */}
              {isFullAdmin && (
                <div
                  style={{
                    marginTop: "2.4rem",
                    paddingTop: "2rem",
                    borderTop: "1px solid rgba(226, 185, 112, 0.25)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "10px",
                      marginBottom: "1rem",
                    }}
                  >
                    <div>
                      <h4
                        style={{
                          fontSize: "1.1rem",
                          color: "#fff",
                          margin: 0,
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <ShieldCheck size={18} color="var(--color-gold)" />
                        <span>{t("admin.devicesTitle", "Registered Manager Hardware & Devices")}</span>
                      </h4>
                      <p style={{ color: "var(--color-text-muted)", fontSize: "0.8rem", margin: "3px 0 0 0" }}>
                        <strong>Admin</strong> (<code>admin_prr</code>) • <strong>Viewer</strong> (<code>viewer_prr</code>)
                      </p>
                    </div>

                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <button
                        type="button"
                        onClick={() => setShowAddDeviceModal(true)}
                        className="btn-gold"
                        style={{
                          padding: "6px 14px",
                          fontSize: "0.8rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          cursor: "pointer",
                        }}
                      >
                        <Plus size={14} />
                        <span>{t("admin.preApproveDevice", "Pre-Approve Device")}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => fetchAuthorizedDevices()}
                        disabled={loadingDevices}
                        className="admin-pill-btn"
                      >
                        <RefreshCw size={13} className={loadingDevices ? "animate-spin" : ""} />
                        <span>{loadingDevices ? t("admin.syncing", "Syncing...") : t("admin.refreshDevices", "Refresh Devices")}</span>
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {authorizedDevicesList.length === 0 ? (
                      <div
                        style={{
                          padding: "16px",
                          borderRadius: "10px",
                          background: "rgba(0,0,0,0.3)",
                          border: "1px solid rgba(255,255,255,0.06)",
                          color: "var(--color-text-muted)",
                          fontSize: "0.82rem",
                          textAlign: "center",
                        }}
                      >
                        {t("admin.noDevicesYet", "No devices registered yet. The first device logging in with the Master Password is auto-registered.")}
                      </div>
                    ) : (
                      authorizedDevicesList.map((dev) => {
                        const isCurrent = dev.device_id === clientDeviceId;
                        const isDeviceActive = dev.is_active !== false;
                        const isVisitorRole = dev.role === "visitor";
                        const isViewerRole = !isVisitorRole && (dev.role === "viewer" || dev.username === "viewer_prr");
                        const effectiveRole = isVisitorRole ? "visitor" : isViewerRole ? "viewer" : "full";
                        const effectiveAccountLabel = isVisitorRole
                          ? t("admin.roleVisitor", "Visitor (Censored)")
                          : isViewerRole
                          ? `${t("admin.roleViewOnly", "View Only")} (viewer_prr)`
                          : `${t("admin.roleFullAdmin", "Full Admin")} (admin_prr)`;
                        return (
                          <div
                            key={dev.device_id}
                            style={{
                              padding: "12px 16px",
                              borderRadius: "12px",
                              background: isCurrent ? "rgba(226, 185, 112, 0.08)" : isDeviceActive ? "rgba(0,0,0,0.3)" : "rgba(239, 68, 68, 0.05)",
                              border: isCurrent
                                ? "1px solid var(--border-gold)"
                                : isDeviceActive
                                ? "1px solid rgba(255,255,255,0.08)"
                                : "1px solid rgba(239, 68, 68, 0.3)",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              flexWrap: "wrap",
                              gap: "10px",
                            }}
                          >
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                <Smartphone size={16} color={isDeviceActive ? (isCurrent ? "var(--color-gold)" : "#94a3b8") : "#ef4444"} />
                                <strong style={{ color: "#fff", fontSize: "0.9rem" }}>{dev.device_name}</strong>
                                
                                {dev.is_primary && (
                                  <span
                                    style={{
                                      background: "rgba(226, 185, 112, 0.2)",
                                      border: "1px solid var(--border-gold)",
                                      color: "var(--color-gold)",
                                      borderRadius: "999px",
                                      padding: "1px 8px",
                                      fontSize: "0.68rem",
                                      fontWeight: 800,
                                      textTransform: "uppercase",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                    }}
                                  >
                                    ★ {t("admin.trustedMasterDevice", "Fully Trusted Master Device")}
                                  </span>
                                )}

                                {isCurrent && (
                                  <span
                                    style={{
                                      background: "rgba(34, 197, 94, 0.2)",
                                      border: "1px solid #22c55e",
                                      color: "#4ade80",
                                      borderRadius: "999px",
                                      padding: "1px 8px",
                                      fontSize: "0.68rem",
                                      fontWeight: 700,
                                      textTransform: "uppercase",
                                    }}
                                  >
                                    {t("admin.thisDeviceBadge", "This Device")}
                                  </span>
                                )}

                                <span
                                  style={{
                                    background: isDeviceActive ? "rgba(34, 197, 94, 0.15)" : "rgba(239, 68, 68, 0.2)",
                                    border: isDeviceActive ? "1px solid rgba(34, 197, 94, 0.4)" : "1px solid rgba(239, 68, 68, 0.5)",
                                    color: isDeviceActive ? "#4ade80" : "#f87171",
                                    borderRadius: "999px",
                                    padding: "1px 8px",
                                    fontSize: "0.68rem",
                                    fontWeight: 700,
                                  }}
                                >
                                  {isDeviceActive ? `✓ ${t("admin.loginAllowedBadge", "Login Allowed")}` : `⛔ ${t("admin.loginBlockedBadge", "Login Blocked")}`}
                                </span>

                                <span
                                  style={{
                                    background: isVisitorRole
                                      ? "rgba(168, 85, 247, 0.15)"
                                      : isViewerRole
                                      ? "rgba(59, 130, 246, 0.15)"
                                      : "rgba(226, 185, 112, 0.15)",
                                    border: isVisitorRole
                                      ? "1px solid rgba(168, 85, 247, 0.4)"
                                      : isViewerRole
                                      ? "1px solid rgba(59, 130, 246, 0.4)"
                                      : "1px solid rgba(226, 185, 112, 0.4)",
                                    color: isVisitorRole ? "#d8b4fe" : isViewerRole ? "#60a5fa" : "var(--color-gold)",
                                    borderRadius: "999px",
                                    padding: "1px 8px",
                                    fontSize: "0.68rem",
                                    fontWeight: 700,
                                  }}
                                >
                                  {t("admin.accountLabel", "Account:")} {effectiveAccountLabel}
                                </span>
                              </div>
                              <div style={{ color: "var(--color-text-muted)", fontSize: "0.75rem", marginTop: "4px" }}>
                                {t("admin.fingerprintShort", "Fingerprint:")} <code style={{ color: "#93c5fd" }}>{dev.device_id}</code> • {t("admin.registeredLabel", "Registered:")}{" "}
                                {dev.registered_at ? new Date(dev.registered_at).toLocaleDateString() : t("admin.activeWord", "Active")}
                                {dev.last_seen && ` • ${t("admin.lastActiveLabel", "Last Active:")} ${new Date(dev.last_seen).toLocaleDateString()}`}
                              </div>
                            </div>

                            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                              {/* Account selector (Admin vs Viewer vs Visitor) & Login Permission toggle */}
                              {!dev.is_primary ? (
                                <>
                                  <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                    <span style={{ fontSize: "0.72rem", color: "var(--color-text-muted)", fontWeight: 600 }}>
                                      {t("admin.accountLabel", "Account:")}
                                    </span>
                                    <select
                                      aria-label={`Account role for ${dev.device_name}`}
                                      value={effectiveRole}
                                      onChange={(e) => handleUpdateDeviceRole(dev.device_id, e.target.value)}
                                      style={{
                                        background: "#0c1d15",
                                        border: isVisitorRole
                                          ? "1px solid rgba(168, 85, 247, 0.45)"
                                          : isViewerRole
                                          ? "1px solid rgba(59, 130, 246, 0.45)"
                                          : "1px solid rgba(226, 185, 112, 0.45)",
                                        color: isVisitorRole ? "#d8b4fe" : isViewerRole ? "#93c5fd" : "var(--color-gold)",
                                        borderRadius: "8px",
                                        padding: "5px 10px",
                                        fontSize: "0.76rem",
                                        fontWeight: 700,
                                        cursor: "pointer",
                                        outline: "none",
                                      }}
                                    >
                                      <option value="full">{t("admin.optRoleFull", "Admin (admin_prr • Full Access)")}</option>
                                      <option value="viewer">{t("admin.optRoleViewer", "Viewer (viewer_prr • View Only)")}</option>
                                      <option value="visitor">{t("admin.optRoleVisitor", "Visitor (Censored View)")}</option>
                                    </select>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => handleToggleDeviceActive(dev.device_id, isDeviceActive)}
                                    style={{
                                      background: isDeviceActive ? "rgba(234, 179, 8, 0.15)" : "rgba(34, 197, 94, 0.2)",
                                      border: isDeviceActive ? "1px solid rgba(234, 179, 8, 0.4)" : "1px solid rgba(34, 197, 94, 0.5)",
                                      color: isDeviceActive ? "#facc15" : "#4ade80",
                                      borderRadius: "8px",
                                      padding: "5px 12px",
                                      fontSize: "0.78rem",
                                      fontWeight: 600,
                                      cursor: "pointer",
                                    }}
                                  >
                                    {isDeviceActive ? t("admin.disableAccessBtn", "Disable Access") : `✓ ${t("admin.allowLoginBtn", "Allow Login")}`}
                                  </button>
                                </>
                              ) : (
                                <span
                                  style={{
                                    color: "var(--color-gold)",
                                    fontSize: "0.74rem",
                                    fontWeight: 600,
                                    padding: "5px 8px",
                                  }}
                                >
                                  {t("admin.protectedPrimaryAdmin", "Protected Primary (Admin)")}
                                </span>
                              )}

                              {!isCurrent && !dev.is_primary && (
                                <button
                                  type="button"
                                  onClick={() => handleRevokeDevice(dev.device_id)}
                                  style={{
                                    background: "rgba(239, 68, 68, 0.15)",
                                    border: "1px solid rgba(239, 68, 68, 0.4)",
                                    color: "#f87171",
                                    borderRadius: "8px",
                                    padding: "5px 12px",
                                    fontSize: "0.78rem",
                                    cursor: "pointer",
                                  }}
                                >
                                  {t("admin.deleteBtn", "Delete")}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* TEMPORARY VISITOR ACCOUNTS PANEL (Full Admin Only) */}
              {isFullAdmin && (
                <div
                  style={{
                    marginTop: "2.4rem",
                    paddingTop: "2rem",
                    borderTop: "1px solid rgba(168, 85, 247, 0.28)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "10px",
                      marginBottom: "1rem",
                    }}
                  >
                    <div>
                      <h4
                        style={{
                          fontSize: "1.1rem",
                          color: "#fff",
                          margin: 0,
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <Eye size={18} color="#c084fc" />
                        <span>{t("admin.tempVisitorsTitle", "Temporary Visitor Accounts (Censored View)")}</span>
                      </h4>
                      <p style={{ color: "var(--color-text-muted)", fontSize: "0.8rem", margin: "3px 0 0 0" }}>
                        {t("admin.tempVisitorsSub", "Create expiring visitor logins that hide guest names, phone numbers, emails, notes, Live Inbox, and device lists.")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchVisitorAccounts?.()}
                      disabled={loadingVisitors}
                      className="admin-pill-btn"
                    >
                      <RefreshCw size={13} className={loadingVisitors ? "animate-spin" : ""} />
                      <span>{loadingVisitors ? t("admin.syncingBtn", "Syncing...") : t("admin.refreshVisitorsBtn", "Refresh Visitors")}</span>
                    </button>
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!handleCreateVisitorAccount) return;
                      const res = await handleCreateVisitorAccount({
                        username: visUser,
                        password: visPass,
                        expiresInMinutes: Number(visExpiryMins) || 1440,
                      });
                      if (res?.ok) {
                        setVisUser("");
                        setVisPass("");
                      }
                    }}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                      gap: "10px",
                      padding: "14px",
                      borderRadius: "12px",
                      background: "rgba(168, 85, 247, 0.06)",
                      border: "1px solid rgba(168, 85, 247, 0.24)",
                      marginBottom: "1rem",
                      alignItems: "end",
                    }}
                  >
                    <div>
                      <label style={{ display: "block", fontSize: "0.75rem", color: "#e9d5ff", marginBottom: "4px", fontWeight: 600 }}>
                        {t("admin.tempUsernameLabel", "Temporary Username")}
                      </label>
                      <input
                        type="text"
                        required
                        value={visUser}
                        onChange={(e) => setVisUser(e.target.value)}
                        placeholder="e.g. visitor_abcd"
                        style={{
                          width: "100%",
                          background: "#0c1d15",
                          border: "1px solid rgba(255,255,255,0.14)",
                          borderRadius: "8px",
                          padding: "8px 10px",
                          color: "#fff",
                          fontSize: "0.82rem",
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "0.75rem", color: "#e9d5ff", marginBottom: "4px", fontWeight: 600 }}>
                        {t("admin.tempPasswordLabel", "Temporary Password")}
                      </label>
                      <input
                        type="text"
                        required
                        value={visPass}
                        onChange={(e) => setVisPass(e.target.value)}
                        placeholder={t("admin.min4Chars", "Min 4 characters")}
                        style={{
                          width: "100%",
                          background: "#0c1d15",
                          border: "1px solid rgba(255,255,255,0.14)",
                          borderRadius: "8px",
                          padding: "8px 10px",
                          color: "#fff",
                          fontSize: "0.82rem",
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "0.75rem", color: "#e9d5ff", marginBottom: "4px", fontWeight: 600 }}>
                        {t("admin.expiresInLabel", "Expires In")}
                      </label>
                      <select
                        value={visExpiryMins}
                        onChange={(e) => setVisExpiryMins(e.target.value)}
                        style={{
                          width: "100%",
                          background: "#0c1d15",
                          border: "1px solid rgba(255,255,255,0.14)",
                          borderRadius: "8px",
                          padding: "8px 10px",
                          color: "#fff",
                          fontSize: "0.82rem",
                        }}
                      >
                        <option value="15">{t("admin.exp15m", "15 Minutes")}</option>
                        <option value="60">{t("admin.exp1h", "1 Hour")}</option>
                        <option value="360">{t("admin.exp6h", "6 Hours")}</option>
                        <option value="1440">{t("admin.exp24h", "24 Hours")}</option>
                        <option value="4320">{t("admin.exp3d", "3 Days")}</option>
                        <option value="10080">{t("admin.exp7d", "7 Days")}</option>
                      </select>
                    </div>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        type="button"
                        onClick={generateRandomVisitorCreds}
                        style={{
                          padding: "8px 12px",
                          borderRadius: "8px",
                          border: "1px solid rgba(168, 85, 247, 0.45)",
                          background: "rgba(168, 85, 247, 0.14)",
                          color: "#e9d5ff",
                          fontSize: "0.78rem",
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                        }}
                      >
                        <Dices size={14} />
                        <span>{t("admin.randomBtn", "Random")}</span>
                      </button>
                      <button
                        type="submit"
                        disabled={creatingVisitor || !visUser.trim() || !visPass.trim()}
                        className="btn-gold"
                        style={{
                          padding: "8px 14px",
                          fontSize: "0.8rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          flex: 1,
                          justifyContent: "center",
                        }}
                      >
                        {creatingVisitor ? t("admin.creatingBtn", "Creating...") : t("admin.createBtn", "Create")}
                      </button>
                    </div>
                  </form>

                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {visitorAccounts.length === 0 ? (
                      <div
                        style={{
                          padding: "14px",
                          borderRadius: "10px",
                          background: "rgba(0,0,0,0.28)",
                          border: "1px solid rgba(255,255,255,0.06)",
                          color: "var(--color-text-muted)",
                          fontSize: "0.8rem",
                          textAlign: "center",
                        }}
                      >
                        {t("admin.noVisitorsYet", "No temporary visitor accounts created yet.")}
                      </div>
                    ) : (
                      visitorAccounts.map((v) => {
                        const inactive = v.isRevoked || v.isExpired;
                        return (
                          <div
                            key={v.id}
                            style={{
                              padding: "10px 14px",
                              borderRadius: "10px",
                              background: inactive ? "rgba(239, 68, 68, 0.05)" : "rgba(0,0,0,0.3)",
                              border: inactive ? "1px solid rgba(239, 68, 68, 0.25)" : "1px solid rgba(168, 85, 247, 0.25)",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              flexWrap: "wrap",
                              gap: "10px",
                            }}
                          >
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                <strong style={{ color: "#fff", fontSize: "0.88rem" }}>{v.username}</strong>
                                <span
                                  style={{
                                    padding: "1px 8px",
                                    borderRadius: "999px",
                                    fontSize: "0.68rem",
                                    fontWeight: 700,
                                    background: v.isRevoked
                                      ? "rgba(239, 68, 68, 0.16)"
                                      : v.isExpired
                                      ? "rgba(234, 179, 8, 0.16)"
                                      : "rgba(74, 222, 128, 0.16)",
                                    color: v.isRevoked ? "#fca5a5" : v.isExpired ? "#fde047" : "#4ade80",
                                  }}
                                >
                                  {v.isRevoked ? t("admin.revokedWord", "Revoked") : v.isExpired ? t("admin.expiredWord", "Expired") : t("admin.activeWord", "Active")}
                                </span>
                              </div>
                              <div style={{ color: "var(--color-text-muted)", fontSize: "0.74rem", marginTop: "3px", display: "flex", alignItems: "center", gap: "5px" }}>
                                <Clock size={12} />
                                <span>{t("admin.expiresLabel", "Expires:")} {new Date(v.expiresAt).toLocaleString()}</span>
                              </div>
                            </div>
                            {!v.isRevoked && (
                              <button
                                type="button"
                                onClick={() => handleRevokeVisitorAccount?.(v.id)}
                                style={{
                                  background: "rgba(239, 68, 68, 0.15)",
                                  border: "1px solid rgba(239, 68, 68, 0.4)",
                                  color: "#f87171",
                                  borderRadius: "8px",
                                  padding: "5px 10px",
                                  fontSize: "0.76rem",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                }}
                              >
                                <Trash2 size={12} />
                                <span>{t("admin.revokeBtn", "Revoke")}</span>
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* PRE-APPROVE NEW DEVICE MODAL */}
              {showAddDeviceModal && (
                <div
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 99999,
                    background: "rgba(0,0,0,0.85)",
                    backdropFilter: "blur(6px)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "20px",
                  }}
                >
                  <div
                    className="glass-panel"
                    style={{
                      maxWidth: "500px",
                      width: "100%",
                      borderRadius: "18px",
                      border: "1px solid var(--border-gold)",
                      padding: "24px",
                      boxShadow: "0 25px 60px rgba(0,0,0,0.9)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <ShieldCheck size={20} color="var(--color-gold)" />
                        <h3 style={{ color: "#fff", fontSize: "1.15rem", margin: 0, fontWeight: 700 }}>
                          {t("admin.preApproveDeviceTitle", "Pre-Approve Allowed Device")}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAddDeviceModal(false)}
                        style={{ background: "transparent", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: "1.2rem" }}
                      >
                        ✕
                      </button>
                    </div>

                    <p style={{ color: "var(--color-text-muted)", fontSize: "0.82rem", margin: "0 0 16px 0", lineHeight: 1.5 }}>
                      {t("admin.preApproveDeviceDesc", "Add a trusted computer, phone, or tablet fingerprint so it can log into the resort administration portal without being rejected.")}
                    </p>

                    <form onSubmit={handleAuthorizeNewDevice} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", color: "var(--color-gold)", marginBottom: "4px", fontWeight: 600 }}>
                          {t("admin.deviceFingerprintReq", "Device Fingerprint / ID *")}
                        </label>
                        <input
                          type="text"
                          required
                          value={newDevId}
                          onChange={(e) => setNewDevId(e.target.value)}
                          placeholder="e.g. dev_9x2k1a_abc123"
                          style={{
                            width: "100%",
                            background: "#0c1d15",
                            border: "1px solid var(--border-glass)",
                            borderRadius: "10px",
                            padding: "0.75rem",
                            color: "#fff",
                            fontSize: "0.88rem",
                            outline: "none",
                            fontFamily: "monospace",
                          }}
                        />
                        <span style={{ fontSize: "0.72rem", color: "var(--color-text-muted)" }}>
                          {t("admin.deviceFingerprintHint", "(Displayed on the login screen or unauthorized device alert on that device)")}
                        </span>
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", color: "var(--color-gold)", marginBottom: "4px", fontWeight: 600 }}>
                          {t("admin.deviceFriendlyName", "Device Friendly Name")}
                        </label>
                        <input
                          type="text"
                          value={newDevName}
                          onChange={(e) => setNewDevName(e.target.value)}
                          placeholder="e.g. Owner MacBook Pro or Reception Tablet"
                          style={{
                            width: "100%",
                            background: "#0c1d15",
                            border: "1px solid var(--border-glass)",
                            borderRadius: "10px",
                            padding: "0.75rem",
                            color: "#fff",
                            fontSize: "0.88rem",
                            outline: "none",
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", color: "var(--color-gold)", marginBottom: "4px", fontWeight: 600 }}>
                          {t("admin.assignAccountRoleLabel", "Assign to Account Role")}
                        </label>
                        <select
                          value={newDevUser}
                          onChange={(e) => setNewDevUser(e.target.value)}
                          style={{
                            width: "100%",
                            background: "#0c1d15",
                            border: "1px solid var(--border-glass)",
                            borderRadius: "10px",
                            padding: "0.75rem",
                            color: "#fff",
                            fontSize: "0.88rem",
                            outline: "none",
                          }}
                        >
                          <option value="admin_prr">{t("admin.optRoleFullAdmin", "Full Management (admin_prr)")}</option>
                          <option value="viewer_prr">{t("admin.optRoleViewerDesk", "View Only Front Desk (viewer_prr)")}</option>
                          <option value="visitor">{t("admin.optRoleTempVisitor", "Temporary Visitor (Censored View)")}</option>
                        </select>
                      </div>

                      <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
                        <button
                          type="button"
                          onClick={() => setShowAddDeviceModal(false)}
                          style={{
                            flex: 1,
                            background: "rgba(255,255,255,0.06)",
                            border: "1px solid var(--border-glass)",
                            color: "#cbd5e1",
                            borderRadius: "10px",
                            padding: "0.75rem",
                            fontSize: "0.85rem",
                            cursor: "pointer",
                          }}
                        >
                          {t("admin.cancelBtn", "Cancel")}
                        </button>
                        <button
                          type="submit"
                          disabled={addingDevice || !newDevId.trim()}
                          className="btn-gold"
                          style={{
                            flex: 2,
                            padding: "0.75rem",
                            justifyContent: "center",
                            fontSize: "0.85rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          <span>{addingDevice ? t("admin.authorizingBtn", "Authorizing...") : `✓ ${t("admin.approveAllowDeviceBtn", "Approve & Allow Device")}`}</span>
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
            )) || null;
}
