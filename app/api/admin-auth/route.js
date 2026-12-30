import { NextResponse } from "next/server";
import {
  authenticateAdminCredentials,
  verifyFullAdminPasscode,
  verifyMasterPasscode,
  verifyAdminSessionToken,
  createAdminSessionToken,
  extractAdminCredential,
  ADMIN_SESSION_COOKIE,
  getAdminCookieOptions,
  checkRateLimit,
  ADMIN_ACCOUNTS,
  revokeAdminDevice,
  allowAdminDevice,
} from "../lib/adminAuth";
import { readVercelGlobalConfigItem, writeVercelGlobalConfigItem } from "../lib/bookingStore";
import {
  listVisitorAccounts,
  createVisitorAccount,
  revokeVisitorAccount,
  authenticateVisitorAccount,
} from "../lib/visitorStore";
import { apiError, ErrorCodes } from "../lib/apiResponse";

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function notifyOwnersOfUnregisteredDevice({ deviceId, deviceName, account, userAgent }) {
  const cleanId = String(deviceId || "").trim();
  if (!cleanId) return;
  const cleanName = String(deviceName || "Unrecognized Device").trim();
  const notifId = `devreq_${cleanId}`;
  const title = `🔐 New Device Login Request (${cleanName})`;
  const roleDesc =
    account.role === "visitor"
      ? "Visitor (Censored View)"
      : account.role === "viewer"
      ? "View Only"
      : "Full Management";
  const message = [
    `An unregistered device entered valid credentials for ${account.username} (${account.label}).`,
    `Device Name: ${cleanName}`,
    `Device ID: ${cleanId}`,
    `Requested Account: ${account.username} (${roleDesc})`,
    userAgent ? `Browser/UA: ${String(userAgent).slice(0, 140)}` : null,
  ]
    .filter(Boolean)
    .join("\n");
  const tags = ["device_request", cleanId];
  const actions = [
    {
      type: "device_request",
      deviceId: cleanId,
      deviceName: cleanName,
      requestedUsername: account.username,
      requestedRole: account.role,
    },
  ];

  try {
    const { getDb, isNeonConfigured, initNeonSchema } = await import("../lib/neonClient");
    if (isNeonConfigured()) {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        await sql`
          INSERT INTO prr_notifications (
            id, booking_id, title, message, priority, tags, actions, is_read, is_confirmed, is_dismissed, created_at
          ) VALUES (
            ${notifId},
            ${cleanId},
            ${title},
            ${message},
            'urgent',
            ${JSON.stringify(tags)}::jsonb,
            ${JSON.stringify(actions)}::jsonb,
            false,
            false,
            false,
            NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            message = EXCLUDED.message,
            tags = EXCLUDED.tags,
            actions = EXCLUDED.actions,
            is_read = false,
            is_dismissed = false,
            created_at = NOW();
        `;
      }
    } else {
      const { getUnifiedStore, saveUnifiedStore } = await import("../lib/bookingStore");
      const store = await getUnifiedStore({ forceRefresh: true });
      const existing = Array.isArray(store.notifications) ? store.notifications : [];
      const nextNotif = {
        id: notifId,
        time: Math.floor(Date.now() / 1000),
        event: "message",
        title,
        message,
        priority: 5,
        tags,
        actions,
        isConfirmed: false,
        isRead: false,
        bookingId: cleanId,
      };
      store.notifications = [nextNotif, ...existing.filter((n) => n && n.id !== notifId)].slice(0, 100);
      store.dismissedNotifications = (store.dismissedNotifications || []).filter((id) => id !== notifId);
      await saveUnifiedStore(store);
    }
  } catch (err) {
    console.warn("Failed to record unregistered device notification:", err);
  }

  // Best-effort push to Owner phones (Web Push full-admin subscriptions + Android ntfy topic if configured)
  try {
    const { dispatchAdminPushAlert } = await import("../lib/pushService");
    await dispatchAdminPushAlert({
      title,
      message,
      url: "/admin",
      tag: notifId,
      fullAdminOnly: true,
    });
  } catch {
    // ignore push errors
  }
}

let fallbackDevicesMemory = [];

async function getFallbackDevices() {
  const remote = await readVercelGlobalConfigItem("authorizedDevices");
  if (Array.isArray(remote)) {
    fallbackDevicesMemory = remote;
    return remote;
  }
  return fallbackDevicesMemory;
}

async function saveFallbackDevices(devices) {
  fallbackDevicesMemory = devices;
  await writeVercelGlobalConfigItem("authorizedDevices", devices);
}

// GET /api/admin-auth - Retrieve list of authorized devices (Full Admin required)
export async function GET(request) {
  try {
    const passcode = extractAdminCredential(request);
    if (!verifyFullAdminPasscode(passcode)) {
      return apiError(ErrorCodes.UNAUTHORIZED, "Unauthorized", 401);
    }

    let devices = [];
    try {
      const { getDb, isNeonConfigured, initNeonSchema } = await import("../lib/neonClient");
      if (isNeonConfigured()) {
        await initNeonSchema();
        const sql = getDb();
        if (sql) {
          const rows = await sql`
            SELECT 
              device_id,
              device_name,
              username,
              role,
              registered_at,
              last_seen,
              is_active,
              COALESCE(is_primary, false) AS is_primary,
              user_agent,
              ip_hint
            FROM prr_authorized_devices
            ORDER BY COALESCE(is_primary, false) DESC, registered_at ASC;
          `;
          devices = rows || [];
        }
      } else {
        devices = await getFallbackDevices();
      }
    } catch (e) {
      console.warn("Neon fetch devices warning:", e);
      devices = await getFallbackDevices();
    }

    return NextResponse.json({ success: true, devices });
  } catch (err) {
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to list devices", 500);
  }
}

// POST /api/admin-auth - Authenticate admin credentials with Device Restriction Check
export async function POST(request) {
  try {
    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const rl = checkRateLimit(`admin_auth:${clientIp}`, 15, 60_000);
    if (!rl.allowed) {
      return apiError(
        ErrorCodes.RATE_LIMITED,
        "Too many authentication attempts. Please wait a minute and try again.",
        429
      );
    }

    const body = (await request.json().catch(() => null)) || {};
    const {
      username,
      password,
      deviceId,
      deviceName,
      registerDevice, // boolean flag if manager is registering this device
      registrationPasscode, // master passcode required to register a new device
    } = body;

    const effectivePassword = password || extractAdminCredential(request) || "";
    let account = authenticateAdminCredentials(username, effectivePassword);
    if (!account) {
      const visitorAuth = await authenticateVisitorAccount(username, effectivePassword);
      if (visitorAuth.matched) {
        if (visitorAuth.expired) {
          return apiError(ErrorCodes.UNAUTHORIZED, visitorAuth.reason || "Visitor account expired.", 401);
        }
        account = visitorAuth.account;
      }
    }
    if (!account && typeof effectivePassword === "string" && effectivePassword.startsWith("prr_tok_")) {
      const session = verifyAdminSessionToken(effectivePassword.trim());
      if (session && (!session.deviceId || session.deviceId === deviceId)) {
        account = {
          username: session.username,
          role: session.role,
          label:
            session.role === "visitor"
              ? "Visitor (Censored)"
              : session.role === "viewer"
              ? ADMIN_ACCOUNTS.viewer.label
              : ADMIN_ACCOUNTS.admin.label,
        };
      }
    }
    if (!account) {
      return apiError(
        ErrorCodes.INVALID_CREDENTIALS,
        "Invalid username or password. Please verify credentials.",
        401
      );
    }

    // Apply strict device verification for Full Management, View-only, and Visitor accounts
    let deviceStatus = "not_required";

    if (!deviceId) {
      return apiError(
        ErrorCodes.DEVICE_FINGERPRINT_MISSING,
        "Device fingerprint missing. Please refresh and try again.",
        403,
        null,
        { requiresDevice: true }
      );
    }

    // Check device authorization against Neon Postgres (with fallback device store when Neon is unconfigured)
    let isAuthorizedDevice = false;
    try {
      const { getDb, isNeonConfigured, initNeonSchema } = await import("../lib/neonClient");
      if (!isNeonConfigured()) {
        const list = await getFallbackDevices();
        const existingDevice = list.find((d) => d.device_id === deviceId);
        const nowIso = new Date().toISOString();

        if (existingDevice) {
          if (!existingDevice.is_active) {
            return apiError(
              ErrorCodes.DEVICE_DEACTIVATED,
              "Device Access Disabled: This device was deactivated by an administrator. Please re-enable it in Admin Settings.",
              403,
              null,
              {
                unregisteredDevice: true,
                deviceId,
                deviceName: existingDevice.device_name || deviceName || "Unrecognized Device",
              }
            );
          }

          const assignedRole =
            existingDevice.role === "visitor"
              ? "visitor"
              : existingDevice.role === "viewer" || existingDevice.username === "viewer_prr"
              ? "viewer"
              : "full";
          const assignedUser =
            assignedRole === "visitor"
              ? existingDevice.username || "visitor"
              : assignedRole === "viewer"
              ? "viewer_prr"
              : "admin_prr";
          const isEscalating =
            (assignedRole === "visitor" && account.role !== "visitor") ||
            (assignedRole === "viewer" && account.role === "full");
          if (isEscalating) {
            if (registerDevice && verifyMasterPasscode(registrationPasscode)) {
              existingDevice.role = account.role;
              existingDevice.username = account.username;
            } else {
              return apiError(
                ErrorCodes.FORBIDDEN,
                `Device Account Restricted: This device is only permitted to sign into the ${assignedRole} account. Ask the owner to update its assigned account in the Device Permission List.`,
                403,
                null,
                {
                  deviceRoleRestricted: true,
                  assignedRole,
                  assignedUsername: assignedUser,
                  deviceId,
                }
              );
            }
          }

          existingDevice.last_seen = nowIso;
          await saveFallbackDevices(list);
          deviceStatus = "authorized";
          isAuthorizedDevice = true;
        } else if (registerDevice) {
          if (!verifyMasterPasscode(registrationPasscode)) {
            return apiError(
              ErrorCodes.UNAUTHORIZED,
              "Unauthorized: Invalid Master password to register new device.",
              401
            );
          }
          const nextList = [
            {
              device_id: deviceId,
              device_name: deviceName || "Approved Resort Device",
              username: account.username,
              role: account.role,
              registered_at: nowIso,
              last_seen: nowIso,
              is_active: true,
              user_agent: request.headers.get("user-agent") || "",
            },
            ...list.filter((d) => d.device_id !== deviceId),
          ];
          await saveFallbackDevices(nextList);
          deviceStatus = "newly_registered";
          isAuthorizedDevice = true;
        } else if (list.length === 0 && account.role === "full") {
          const nextList = [
            {
              device_id: deviceId,
              device_name: deviceName || "Primary Admin Device",
              username: account.username,
              role: account.role,
              registered_at: nowIso,
              last_seen: nowIso,
              is_active: true,
              user_agent: request.headers.get("user-agent") || "",
            },
          ];
          await saveFallbackDevices(nextList);
          deviceStatus = "auto_registered_primary";
          isAuthorizedDevice = true;
        } else {
          await notifyOwnersOfUnregisteredDevice({
            deviceId,
            deviceName,
            account,
            userAgent: request.headers.get("user-agent") || "",
          });
          return apiError(
            ErrorCodes.UNREGISTERED_DEVICE,
            "Unauthorized Device: This device is not approved to access the resort admin portal. A login approval request has been sent to the resort owner.",
            403,
            null,
            {
              unregisteredDevice: true,
              deviceId,
              deviceName: deviceName || "Unrecognized Device",
            }
          );
        }
      } else {
        await initNeonSchema();
        const sql = getDb();
        if (!sql) {
          return apiError(
            ErrorCodes.DATABASE_UNAVAILABLE,
            "Security Check Unavailable: Failed to connect to device database.",
            503
          );
        }

        // Check if current device is registered in database
        const existingDeviceRows = await sql`
          SELECT * FROM prr_authorized_devices 
          WHERE device_id = ${deviceId}
          LIMIT 1;
        `;
        const existingDevice = existingDeviceRows && existingDeviceRows.length > 0 ? existingDeviceRows[0] : null;

        if (existingDevice) {
          if (!existingDevice.is_active) {
            // Device is explicitly disabled/blocked by administrator
            return apiError(
              ErrorCodes.DEVICE_DEACTIVATED,
              "Device Access Disabled: This device was deactivated by an administrator. Please re-enable it in Admin Settings.",
              403,
              null,
              {
                unregisteredDevice: true,
                deviceId,
                deviceName: existingDevice.device_name || deviceName || "Unrecognized Device",
              }
            );
          }

          const assignedRole =
            existingDevice.role === "visitor"
              ? "visitor"
              : existingDevice.role === "viewer" || existingDevice.username === "viewer_prr"
              ? "viewer"
              : "full";
          const assignedUser =
            assignedRole === "visitor"
              ? existingDevice.username || "visitor"
              : assignedRole === "viewer"
              ? "viewer_prr"
              : "admin_prr";
          const isEscalating =
            (assignedRole === "visitor" && account.role !== "visitor") ||
            (assignedRole === "viewer" && account.role === "full");
          if (isEscalating) {
            if (registerDevice && verifyMasterPasscode(registrationPasscode)) {
              await sql`
                UPDATE prr_authorized_devices
                SET role = ${account.role}, username = ${account.username}, last_seen = NOW(), user_agent = ${request.headers.get("user-agent") || ""}
                WHERE device_id = ${deviceId};
              `;
              deviceStatus = "authorized";
              isAuthorizedDevice = true;
            } else {
              return apiError(
                ErrorCodes.FORBIDDEN,
                `Device Account Restricted: This device is only permitted to sign into the ${assignedRole} account. Ask the owner to update its assigned account in the Device Permission List.`,
                403,
                null,
                {
                  deviceRoleRestricted: true,
                  assignedRole,
                  assignedUsername: assignedUser,
                  deviceId,
                }
              );
            }
          } else {
            // Device is approved & active! Update last seen
            await sql`
              UPDATE prr_authorized_devices 
              SET last_seen = NOW(), user_agent = ${request.headers.get("user-agent") || ""}
              WHERE device_id = ${deviceId};
            `;
            deviceStatus = "authorized";
            isAuthorizedDevice = true;
          }
        } else if (registerDevice) {
          // Explicit device registration requested with master passcode
          if (!verifyMasterPasscode(registrationPasscode)) {
            return apiError(
              ErrorCodes.UNAUTHORIZED,
              "Unauthorized: Invalid Master password to register new device.",
              401
            );
          }

          await sql`
            INSERT INTO prr_authorized_devices (
              device_id, device_name, username, role, registered_at, last_seen, is_active, user_agent
            ) VALUES (
              ${deviceId},
              ${deviceName || "Approved Resort Device"},
              ${account.username},
              ${account.role},
              NOW(),
              NOW(),
              true,
              ${request.headers.get("user-agent") || ""}
            )
            ON CONFLICT (device_id) DO UPDATE SET
              device_name = EXCLUDED.device_name,
              last_seen = NOW(),
              is_active = true;
          `;
          deviceStatus = "newly_registered";
          isAuthorizedDevice = true;
        } else {
          // Check if there are ANY devices registered in the system (active or inactive)
          const countRows = await sql`SELECT count(*)::int as total FROM prr_authorized_devices;`;
          const totalRegistered = countRows[0]?.total || 0;

          // If no devices have EVER been registered, register this first device automatically (Full Admin only)
          if (totalRegistered === 0 && account.role === "full") {
            await sql`
              INSERT INTO prr_authorized_devices (
                device_id, device_name, username, role, registered_at, last_seen, is_active, user_agent
              ) VALUES (
                ${deviceId},
                ${deviceName || "Primary Admin Device"},
                ${account.username},
                ${account.role},
                NOW(),
                NOW(),
                true,
                ${request.headers.get("user-agent") || ""}
              )
              ON CONFLICT (device_id) DO UPDATE SET
                last_seen = NOW(),
                is_active = true;
            `;
            deviceStatus = "auto_registered_primary";
            isAuthorizedDevice = true;
          } else {
            // Unapproved device - STRICTLY DENIED & notify owners!
            await notifyOwnersOfUnregisteredDevice({
              deviceId,
              deviceName,
              account,
              userAgent: request.headers.get("user-agent") || "",
            });
            return apiError(
              ErrorCodes.UNREGISTERED_DEVICE,
              "Unauthorized Device: This device is not approved to access the resort admin portal. A login approval request has been sent to the resort owner.",
              403,
              null,
              {
                unregisteredDevice: true,
                deviceId,
                deviceName: deviceName || "Unrecognized Device",
              }
            );
          }
        }
      }
    } catch (dbErr) {
      console.error("Device verification error:", dbErr);
      return apiError(
        ErrorCodes.DATABASE_UNAVAILABLE,
        "Device authorization check failed. Access blocked for security.",
        403
      );
    }

    if (!isAuthorizedDevice) {
      return apiError(
        ErrorCodes.UNREGISTERED_DEVICE,
        "Unauthorized Device: This device is not approved to access the resort portal.",
        403,
        null,
        {
          unregisteredDevice: true,
          deviceId,
          deviceName: deviceName || "Unrecognized Device",
        }
      );
    }

    allowAdminDevice(deviceId);
    const token = createAdminSessionToken(account.username, account.role, deviceId, account.expiresAtMs || null);
    const cookieMaxAge = account.expiresAtMs
      ? Math.max(60, Math.floor((account.expiresAtMs - Date.now()) / 1000))
      : 24 * 60 * 60;
    const response = NextResponse.json({
      success: true,
      user: {
        username: account.username,
        role: account.role, // "full" | "viewer" | "visitor"
        label: account.label,
        ...(account.expiresAtMs ? { expiresAt: new Date(account.expiresAtMs).toISOString() } : {}),
      },
      deviceStatus,
      token,
    });
    response.cookies.set(ADMIN_SESSION_COOKIE, token, getAdminCookieOptions(cookieMaxAge));
    return response;
  } catch (err) {
    console.error("Admin Auth Error:", err);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Authentication system error.", 500);
  }
}

// DELETE /api/admin-auth - Revoke/Remove an authorized device (Full Admin required)
export async function DELETE(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const { deviceId } = body;
    const passcode = extractAdminCredential(request, body);

    if (!verifyFullAdminPasscode(passcode)) {
      return apiError(ErrorCodes.UNAUTHORIZED, "Unauthorized", 401);
    }

    if (!deviceId) {
      return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Missing deviceId", 400);
    }

    try {
      const { getDb, isNeonConfigured, initNeonSchema } = await import("../lib/neonClient");
      if (isNeonConfigured()) {
        await initNeonSchema();
        const sql = getDb();
        if (sql) {
          // Check if device is marked as primary/fully trusted
          const targetDevRows = await sql`
            SELECT COALESCE(is_primary, false) AS is_primary FROM prr_authorized_devices WHERE device_id = ${deviceId} LIMIT 1;
          `;
          const targetDev = targetDevRows?.[0];
          if (targetDev && targetDev.is_primary) {
            return apiError(
              ErrorCodes.PRIMARY_DEVICE_PROTECTED,
              "Cannot delete the Primary Fully-Trusted Device. At least one master device must always remain protected.",
              400
            );
          }

          // Also check that deleting this device doesn't leave 0 devices
          const countRows = await sql`SELECT count(*)::int as total FROM prr_authorized_devices;`;
          if ((countRows?.[0]?.total || 0) <= 1) {
            return apiError(
              ErrorCodes.LAST_DEVICE_PROTECTED,
              "Cannot delete the last remaining authorized device. There must always be at least one trusted device.",
              400
            );
          }

          await sql`DELETE FROM prr_authorized_devices WHERE device_id = ${deviceId};`;
        }
      } else {
        const list = await getFallbackDevices();
        const targetDev = list.find((d) => d.device_id === deviceId);
        if (targetDev && targetDev.is_primary) {
          return apiError(
            ErrorCodes.PRIMARY_DEVICE_PROTECTED,
            "Cannot delete the Primary Fully-Trusted Device.",
            400
          );
        }
        if (list.length <= 1) {
          return apiError(
            ErrorCodes.LAST_DEVICE_PROTECTED,
            "Cannot delete the last remaining authorized device.",
            400
          );
        }
        await saveFallbackDevices(list.filter((d) => d.device_id !== deviceId));
      }
    } catch (e) {
      console.warn("Neon delete device warning:", e);
    }

    revokeAdminDevice(deviceId);
    return NextResponse.json({ success: true, revokedDeviceId: deviceId });
  } catch (err) {
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to revoke device.", 500);
  }
}

// PATCH /api/admin-auth - Toggle authorization (approve / block) or add new device (Full Admin required)
export async function PATCH(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const { action, deviceId, deviceName, isActive, username, role, isPrimary } = body;
    const passcode = extractAdminCredential(request, body);

    if (!verifyFullAdminPasscode(passcode)) {
      return apiError(ErrorCodes.UNAUTHORIZED, "Unauthorized: Invalid Master Admin passcode.", 401);
    }

    if (action === "list_visitors") {
      const visitors = await listVisitorAccounts();
      return NextResponse.json({ success: true, visitors });
    }
    if (action === "create_visitor") {
      try {
        const visitor = await createVisitorAccount({
          username: body.visitorUsername || username,
          password: body.visitorPassword || body.password,
          expiresInMinutes: body.expiresInMinutes,
          createdBy: body.createdBy || "admin_prr",
        });
        return NextResponse.json({ success: true, visitor });
      } catch (err) {
        return apiError(ErrorCodes.INVALID_PAYLOAD, err?.message || "Invalid visitor account payload.", 400);
      }
    }
    if (action === "revoke_visitor") {
      const targetId = body.visitorId || body.id;
      if (!targetId) {
        return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Missing visitorId.", 400);
      }
      await revokeVisitorAccount(targetId);
      return NextResponse.json({ success: true, revokedVisitorId: targetId });
    }

    const { getDb, isNeonConfigured, initNeonSchema } = await import("../lib/neonClient");
    if (!isNeonConfigured()) {
      const list = await getFallbackDevices();
      const nowIso = new Date().toISOString();
      if (action === "toggle_active") {
        if (!deviceId) return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Missing deviceId.", 400);
        const targetDev = list.find((d) => d.device_id === deviceId);
        if (targetDev && targetDev.is_primary && !isActive) {
          return apiError(
            ErrorCodes.PRIMARY_DEVICE_PROTECTED,
            "Cannot disable the Primary Fully-Trusted Device.",
            400
          );
        }
        const nextActive = Boolean(isActive);
        const updated = list.map((d) =>
          d.device_id === deviceId ? { ...d, is_active: nextActive, last_seen: nowIso } : d
        );
        await saveFallbackDevices(updated);
        if (nextActive) allowAdminDevice(deviceId);
        else revokeAdminDevice(deviceId);
        return NextResponse.json({ success: true, deviceId, isActive: nextActive });
      }
      if (action === "update_role") {
        if (!deviceId) return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Missing deviceId.", 400);
        const targetDev = list.find((d) => d.device_id === deviceId);
        if (!targetDev) {
          return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Device not found.", 404);
        }
        const normalizedRole =
          role === "visitor"
            ? "visitor"
            : role === "viewer" || username === "viewer_prr"
            ? "viewer"
            : "full";
        const normalizedUser =
          normalizedRole === "visitor"
            ? "visitor"
            : normalizedRole === "viewer"
            ? "viewer_prr"
            : "admin_prr";
        if (targetDev.is_primary && normalizedRole !== "full") {
          return apiError(
            ErrorCodes.PRIMARY_DEVICE_PROTECTED,
            "Cannot downgrade the Primary Fully-Trusted Device.",
            400
          );
        }
        const updated = list.map((d) =>
          d.device_id === deviceId
            ? { ...d, role: normalizedRole, username: normalizedUser, last_seen: nowIso }
            : d
        );
        await saveFallbackDevices(updated);
        if (normalizedRole !== "full") revokeAdminDevice(deviceId);
        return NextResponse.json({
          success: true,
          deviceId,
          role: normalizedRole,
          username: normalizedUser,
        });
      }
      if (action === "authorize_new") {
        if (!deviceId || !String(deviceId).trim()) {
          return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Device fingerprint / ID is required.", 400);
        }
        const cleanId = String(deviceId).trim();
        const cleanName = String(deviceName || "Approved Admin Hardware").trim();
        const targetRole =
          role === "visitor"
            ? "visitor"
            : username === "viewer_prr" || role === "viewer"
            ? "viewer"
            : "full";
        const targetUser =
          targetRole === "visitor"
            ? username || "visitor"
            : targetRole === "viewer"
            ? "viewer_prr"
            : "admin_prr";
        const newDev = {
          device_id: cleanId,
          device_name: cleanName,
          username: targetUser,
          role: targetRole,
          registered_at: nowIso,
          last_seen: nowIso,
          is_active: true,
          is_primary: Boolean(isPrimary),
          user_agent: "Manually authorized by Administrator",
        };
        await saveFallbackDevices([newDev, ...list.filter((d) => d.device_id !== cleanId)]);
        allowAdminDevice(cleanId);
        return NextResponse.json({ success: true, device: newDev });
      }
      if (action === "block_device") {
        if (!deviceId || !String(deviceId).trim()) {
          return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Device fingerprint / ID is required.", 400);
        }
        const cleanId = String(deviceId).trim();
        const existing = list.find((d) => d.device_id === cleanId);
        if (existing?.is_primary) {
          return apiError(ErrorCodes.PRIMARY_DEVICE_PROTECTED, "Cannot block the Primary Fully-Trusted Device.", 400);
        }
        const blockedDev = {
          device_id: cleanId,
          device_name: String(deviceName || existing?.device_name || "Blocked Device").trim(),
          username: existing?.username || "viewer_prr",
          role: existing?.role || "viewer",
          registered_at: existing?.registered_at || nowIso,
          last_seen: nowIso,
          is_active: false,
          is_primary: false,
          user_agent: existing?.user_agent || "Blocked by Administrator",
        };
        await saveFallbackDevices([blockedDev, ...list.filter((d) => d.device_id !== cleanId)]);
        revokeAdminDevice(cleanId);
        return NextResponse.json({ success: true, device: blockedDev, blocked: true });
      }
      return apiError(ErrorCodes.INVALID_ACTION, "Invalid action specified.", 400);
    }

    await initNeonSchema();
    const sql = getDb();
    if (!sql) {
      return apiError(ErrorCodes.DATABASE_UNAVAILABLE, "Database connection failed.", 503);
    }

    if (action === "toggle_active") {
      if (!deviceId) return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Missing deviceId.", 400);
      // Protect primary device from being disabled
      const devRows = await sql`
        SELECT COALESCE(is_primary, false) AS is_primary FROM prr_authorized_devices WHERE device_id = ${deviceId} LIMIT 1;
      `;
      if (devRows?.[0]?.is_primary && !isActive) {
        return apiError(
          ErrorCodes.PRIMARY_DEVICE_PROTECTED,
          "Cannot disable the Primary Fully-Trusted Device.",
          400
        );
      }
      const nextActive = Boolean(isActive);
      await sql`
        UPDATE prr_authorized_devices 
        SET is_active = ${nextActive}, last_seen = NOW()
        WHERE device_id = ${deviceId};
      `;
      if (nextActive) allowAdminDevice(deviceId);
      else revokeAdminDevice(deviceId);
      return NextResponse.json({ success: true, deviceId, isActive: nextActive });
    }

    if (action === "update_role") {
      if (!deviceId) return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Missing deviceId.", 400);
      const devRows = await sql`
        SELECT COALESCE(is_primary, false) AS is_primary FROM prr_authorized_devices WHERE device_id = ${deviceId} LIMIT 1;
      `;
      const normalizedRole =
        role === "visitor"
          ? "visitor"
          : role === "viewer" || username === "viewer_prr"
          ? "viewer"
          : "full";
      const normalizedUser =
        normalizedRole === "visitor"
          ? "visitor"
          : normalizedRole === "viewer"
          ? "viewer_prr"
          : "admin_prr";
      if (devRows?.[0]?.is_primary && normalizedRole !== "full") {
        return apiError(
          ErrorCodes.PRIMARY_DEVICE_PROTECTED,
          "Cannot downgrade the Primary Fully-Trusted Device.",
          400
        );
      }
      await sql`
        UPDATE prr_authorized_devices
        SET role = ${normalizedRole}, username = ${normalizedUser}, last_seen = NOW()
        WHERE device_id = ${deviceId};
      `;
      if (normalizedRole !== "full") revokeAdminDevice(deviceId);
      return NextResponse.json({
        success: true,
        deviceId,
        role: normalizedRole,
        username: normalizedUser,
      });
    }

    if (action === "authorize_new") {
      if (!deviceId || !String(deviceId).trim()) {
        return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Device fingerprint / ID is required.", 400);
      }
      const cleanId = String(deviceId).trim();
      const cleanName = String(deviceName || "Approved Admin Hardware").trim();
      const targetRole =
        role === "visitor"
          ? "visitor"
          : username === "viewer_prr" || role === "viewer"
          ? "viewer"
          : "full";
      const targetUser =
        targetRole === "visitor"
          ? username || "visitor"
          : targetRole === "viewer"
          ? "viewer_prr"
          : "admin_prr";

      await sql`
        INSERT INTO prr_authorized_devices (
          device_id, device_name, username, role, registered_at, last_seen, is_active, is_primary, user_agent
        ) VALUES (
          ${cleanId},
          ${cleanName},
          ${targetUser},
          ${targetRole},
          NOW(),
          NOW(),
          true,
          false,
          'Manually authorized by Administrator'
        )
        ON CONFLICT (device_id) DO UPDATE SET
          device_name = EXCLUDED.device_name,
          username = EXCLUDED.username,
          role = EXCLUDED.role,
          is_active = true,
          last_seen = NOW();
      `;
      allowAdminDevice(cleanId);

      return NextResponse.json({
        success: true,
        device: {
          device_id: cleanId,
          device_name: cleanName,
          username: targetUser,
          role: targetRole,
          is_active: true,
          is_primary: false,
        },
      });
    }

    if (action === "block_device") {
      if (!deviceId || !String(deviceId).trim()) {
        return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Device fingerprint / ID is required.", 400);
      }
      const cleanId = String(deviceId).trim();
      const devRows = await sql`
        SELECT COALESCE(is_primary, false) AS is_primary FROM prr_authorized_devices WHERE device_id = ${cleanId} LIMIT 1;
      `;
      if (devRows?.[0]?.is_primary) {
        return apiError(ErrorCodes.PRIMARY_DEVICE_PROTECTED, "Cannot block the Primary Fully-Trusted Device.", 400);
      }
      const cleanName = String(deviceName || "Blocked Device").trim();
      await sql`
        INSERT INTO prr_authorized_devices (
          device_id, device_name, username, role, registered_at, last_seen, is_active, is_primary, user_agent
        ) VALUES (
          ${cleanId},
          ${cleanName},
          'viewer_prr',
          'viewer',
          NOW(),
          NOW(),
          false,
          false,
          'Blocked by Administrator'
        )
        ON CONFLICT (device_id) DO UPDATE SET
          is_active = false,
          last_seen = NOW();
      `;
      revokeAdminDevice(cleanId);
      return NextResponse.json({
        success: true,
        blocked: true,
        device: { device_id: cleanId, device_name: cleanName, is_active: false },
      });
    }

    return apiError(ErrorCodes.INVALID_ACTION, "Invalid action specified.", 400);
  } catch (err) {
    console.error("Admin Auth PATCH Error:", err);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to update device authorization.", 500);
  }
}
