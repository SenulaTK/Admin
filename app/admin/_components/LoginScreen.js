"use client";

import { AlertCircle, Lock, ShieldCheck } from "lucide-react";

export default function LoginScreen({
  authError,
  authLoading,
  clientDeviceId,
  clientDeviceName,
  deviceRegisterPass,
  handleLogin,
  passcode,
  registeringDevice,
  setAuthError,
  setDeviceRegisterPass,
  setPasscode,
  setRegisteringDevice,
  setUnregisteredModal,
  setUsername,
  t,
  unregisteredModal,
  username,
}) {
  return (<div
            className="glass-panel"
            style={{
              padding: "2.8rem 2.2rem",
              borderRadius: "24px",
              border: "1px solid var(--border-gold)",
              maxWidth: "460px",
              margin: "0 auto",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.8)",
              textAlign: "center",
            }}
          >
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "50%",
                background: "rgba(226, 185, 112, 0.15)",
                border: "1px solid var(--border-gold)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--color-gold)",
                margin: "0 auto 1.2rem",
              }}
            >
              <Lock size={26} />
            </div>

            <h2 style={{ fontSize: "1.4rem", color: "#fff", marginBottom: "0.4rem", fontWeight: 600 }}>
              {t("admin.loginTitle", "Staff & Management Login")}
            </h2>
            <p style={{ color: "var(--color-text-muted)", fontSize: "0.85rem", marginBottom: "1.6rem" }}>
              {t("admin.loginDesc", "Please enter your authorized username and password to access the resort command center.")}
            </p>

            <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div style={{ textAlign: "left" }}>
                <label style={{ display: "block", fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: "6px" }}>
                  {t("admin.username", "Username")}
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (authError) setAuthError("");
                  }}
                  placeholder="e.g. admin_prr or viewer_prr"
                  style={{
                    width: "100%",
                    background: "#0c1d15",
                    border: authError ? "1px solid #ef4444" : "1px solid var(--border-glass)",
                    borderRadius: "12px",
                    padding: "0.8rem 1rem",
                    color: "#fff",
                    fontSize: "0.95rem",
                    outline: "none",
                  }}
                  autoFocus
                />
              </div>

              <div style={{ textAlign: "left" }}>
                <label style={{ display: "block", fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: "6px" }}>
                  {t("admin.password", "Password")}
                </label>
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => {
                    setPasscode(e.target.value);
                    if (authError) setAuthError("");
                  }}
                  placeholder={t("admin.passwordPlaceholder", "Enter account password")}
                  style={{
                    width: "100%",
                    background: "#0c1d15",
                    border: authError ? "1px solid #ef4444" : "1px solid var(--border-glass)",
                    borderRadius: "12px",
                    padding: "0.8rem 1rem",
                    color: "#fff",
                    fontSize: "0.95rem",
                    outline: "none",
                  }}
                />
              </div>

              {authError && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    color: "#f87171",
                    fontSize: "0.84rem",
                    textAlign: "left",
                    background: "rgba(239, 68, 68, 0.1)",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid rgba(239, 68, 68, 0.25)",
                  }}
                >
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="btn-gold"
                style={{
                  padding: "0.9rem",
                  justifyContent: "center",
                  width: "100%",
                  fontSize: "0.95rem",
                  marginTop: "0.4rem",
                }}
              >
                <span>{authLoading ? t("admin.verifying", "Verifying Device & Credentials...") : t("admin.loginBtn", "Authorize & Enter Portal")}</span>
              </button>

              {/* Current Device Identity Indicator */}
              <div
                style={{
                  marginTop: "0.6rem",
                  padding: "8px 12px",
                  borderRadius: "8px",
                  background: "rgba(255, 255, 255, 0.03)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: "0.75rem",
                  color: "var(--color-text-muted)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <ShieldCheck size={14} color="var(--color-gold)" />
                  <span>{t("admin.deviceLabel", "Device:")} <strong style={{ color: "#fff" }}>{clientDeviceName || t("admin.currentBrowser", "Current Browser")}</strong></span>
                </div>
                <span style={{ fontSize: "0.7rem", opacity: 0.7 }}>
                  {clientDeviceId ? clientDeviceId.slice(0, 10) + "..." : ""}
                </span>
              </div>
            </form>

            {/* UNREGISTERED DEVICE APPROVAL MODAL */}
            {unregisteredModal && (
              <div
                style={{
                  position: "fixed",
                  inset: 0,
                  zIndex: 99999,
                  background: "rgba(0,0,0,0.85)",
                  backdropFilter: "blur(8px)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "20px",
                }}
              >
                <div
                  className="glass-panel"
                  style={{
                    maxWidth: "460px",
                    width: "100%",
                    borderRadius: "18px",
                    border: "1px solid var(--border-gold)",
                    padding: "24px",
                    textAlign: "center",
                    boxShadow: "0 25px 60px rgba(0,0,0,0.9)",
                  }}
                >
                  <div
                    style={{
                      width: "50px",
                      height: "50px",
                      borderRadius: "50%",
                      background: "rgba(239, 68, 68, 0.15)",
                      border: "1.5px solid #ef4444",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#ef4444",
                      margin: "0 auto 1rem",
                    }}
                  >
                    <Lock size={24} />
                  </div>

                  <h3 style={{ color: "#fff", fontSize: "1.25rem", margin: "0 0 6px 0", fontWeight: 700 }}>
                    {t("admin.unrecognizedDeviceTitle", "Unrecognized Manager Device")}
                  </h3>
                  <p style={{ color: "var(--color-text-muted)", fontSize: "0.82rem", lineHeight: 1.5, margin: "0 0 16px 0" }}>
                    {t("admin.unrecognizedDeviceDesc", "Security policy: Full Management (admin_prr) can only access the resort system from registered, authorized hardware.")}
                  </p>

                  <div
                    style={{
                      background: "rgba(0,0,0,0.4)",
                      borderRadius: "10px",
                      border: "1px solid rgba(226, 185, 112, 0.25)",
                      padding: "12px",
                      textAlign: "left",
                      fontSize: "0.8rem",
                      marginBottom: "16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--color-text-muted)" }}>{t("admin.detectedDeviceLabel", "Detected Device:")}</span>
                      <strong style={{ color: "var(--color-gold)" }}>{clientDeviceName}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--color-text-muted)" }}>{t("admin.deviceFingerprintLabel", "Device Fingerprint:")}</span>
                      <code style={{ color: "#93c5fd", fontSize: "0.75rem" }}>{clientDeviceId}</code>
                    </div>
                  </div>

                  <div style={{ textAlign: "left", marginBottom: "16px" }}>
                    <label style={{ display: "block", fontSize: "0.8rem", color: "var(--color-gold)", marginBottom: "6px", fontWeight: 600 }}>
                      {t("admin.enterMasterPasswordLabel", "Enter Master Password to Register & Authorize:")}
                    </label>
                    <input
                      type="password"
                      value={deviceRegisterPass}
                      onChange={(e) => setDeviceRegisterPass(e.target.value)}
                      placeholder={t("admin.masterPasswordPlaceholder", "Master Management Password")}
                      style={{
                        width: "100%",
                        background: "#0c1d15",
                        border: "1px solid var(--border-glass)",
                        borderRadius: "10px",
                        padding: "0.75rem 0.9rem",
                        color: "#fff",
                        fontSize: "0.9rem",
                        outline: "none",
                      }}
                    />
                  </div>

                  <div style={{ display: "flex", gap: "10px" }}>
                    <button
                      type="button"
                      onClick={() => setUnregisteredModal(false)}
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
                      type="button"
                      disabled={registeringDevice || !deviceRegisterPass}
                      onClick={() => {
                        setRegisteringDevice(true);
                        handleLogin(null, true);
                      }}
                      className="btn-gold"
                      style={{
                        flex: 2,
                        padding: "0.75rem",
                        justifyContent: "center",
                        fontSize: "0.85rem",
                        fontWeight: 700,
                      }}
                    >
                      <ShieldCheck size={16} />
                      <span>{registeringDevice ? t("admin.registeringBtn", "Registering...") : t("admin.approveRegisterDevice", "Approve & Register Device")}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>) || null;
}
