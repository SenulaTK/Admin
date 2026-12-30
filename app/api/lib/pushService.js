import * as webpush from "web-push";
import { getDb, isNeonConfigured, initNeonSchema } from "./neonClient";
import { readVercelGlobalConfigItem, writeVercelGlobalConfigItem } from "./bookingStore";
import { readStoredResortSettings } from "../settings/route";

let cachedVapidKeys = null;
let fallbackSubsMemory = [];

async function getFallbackSubscriptions() {
  const remote = await readVercelGlobalConfigItem("adminPushSubscriptions");
  if (Array.isArray(remote) && (remote.length > 0 || fallbackSubsMemory.length === 0)) {
    fallbackSubsMemory = remote;
    return remote;
  }
  return fallbackSubsMemory;
}

async function saveFallbackSubscriptions(subs) {
  fallbackSubsMemory = subs;
  await writeVercelGlobalConfigItem("adminPushSubscriptions", subs);
}

export async function getOrCreateVapidKeys() {
  if (cachedVapidKeys) return cachedVapidKeys;

  const envPub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY;
  const envPriv = process.env.VAPID_PRIVATE_KEY;
  if (envPub && envPriv) {
    cachedVapidKeys = { publicKey: envPub.trim(), privateKey: envPriv.trim() };
    return cachedVapidKeys;
  }

  try {
    if (isNeonConfigured()) {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        const rows = await sql`
          SELECT value FROM prr_settings WHERE key = 'vapid_keys' LIMIT 1;
        `;
        const stored = rows?.[0]?.value;
        if (stored && stored.publicKey && stored.privateKey) {
          cachedVapidKeys = { publicKey: stored.publicKey, privateKey: stored.privateKey };
          return cachedVapidKeys;
        }
      }
    } else {
      const remote = await readVercelGlobalConfigItem("vapidKeys");
      if (remote && remote.publicKey && remote.privateKey) {
        cachedVapidKeys = { publicKey: remote.publicKey, privateKey: remote.privateKey };
        return cachedVapidKeys;
      }
    }
  } catch (err) {
    console.warn("Read VAPID keys warning:", err);
  }

  const generated = webpush.generateVAPIDKeys();
  cachedVapidKeys = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
  };

  try {
    if (isNeonConfigured()) {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        await sql`
          INSERT INTO prr_settings (key, value, updated_at)
          VALUES ('vapid_keys', ${JSON.stringify(cachedVapidKeys)}::jsonb, NOW())
          ON CONFLICT (key) DO NOTHING;
        `;
        // Re-read in case another serverless instance won the race
        const rows = await sql`
          SELECT value FROM prr_settings WHERE key = 'vapid_keys' LIMIT 1;
        `;
        if (rows?.[0]?.value?.publicKey && rows?.[0]?.value?.privateKey) {
          cachedVapidKeys = {
            publicKey: rows[0].value.publicKey,
            privateKey: rows[0].value.privateKey,
          };
        }
      }
    } else {
      await writeVercelGlobalConfigItem("vapidKeys", cachedVapidKeys);
    }
  } catch (err) {
    console.warn("Persist VAPID keys warning:", err);
  }

  return cachedVapidKeys;
}

export async function savePushSubscription({ subscription, deviceId = "", username = "admin_prr", role = "full" }) {
  if (!subscription || typeof subscription.endpoint !== "string" || !subscription.endpoint.trim()) {
    throw new Error("Valid Web Push subscription object with endpoint is required.");
  }
  const endpoint = subscription.endpoint.trim();
  const cleanRole = role === "viewer" ? "viewer" : "full";

  if (isNeonConfigured()) {
    await initNeonSchema();
    const sql = getDb();
    if (sql) {
      await sql`
        INSERT INTO prr_push_subscriptions (
          endpoint, device_id, username, role, subscription, created_at, updated_at
        ) VALUES (
          ${endpoint},
          ${String(deviceId || "")},
          ${String(username || "admin_prr")},
          ${cleanRole},
          ${JSON.stringify(subscription)}::jsonb,
          NOW(),
          NOW()
        )
        ON CONFLICT (endpoint) DO UPDATE SET
          device_id = EXCLUDED.device_id,
          username = EXCLUDED.username,
          role = EXCLUDED.role,
          subscription = EXCLUDED.subscription,
          updated_at = NOW();
      `;
      return { endpoint };
    }
  }

  const list = await getFallbackSubscriptions();
  const row = {
    endpoint,
    device_id: String(deviceId || ""),
    username: String(username || "admin_prr"),
    role: cleanRole,
    subscription,
    created_at: new Date().toISOString(),
  };
  await saveFallbackSubscriptions([row, ...list.filter((s) => s.endpoint !== endpoint)]);
  return { endpoint };
}

export async function removePushSubscription(endpointOrDeviceId) {
  const target = String(endpointOrDeviceId || "").trim();
  if (!target) return false;

  if (isNeonConfigured()) {
    await initNeonSchema();
    const sql = getDb();
    if (sql) {
      await sql`
        DELETE FROM prr_push_subscriptions
        WHERE endpoint = ${target} OR device_id = ${target};
      `;
      return true;
    }
  }

  const list = await getFallbackSubscriptions();
  await saveFallbackSubscriptions(
    list.filter((s) => s.endpoint !== target && s.device_id !== target)
  );
  return true;
}

export async function listPushSubscriptions() {
  try {
    if (isNeonConfigured()) {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        const rows = await sql`
          SELECT endpoint, device_id, username, role, subscription
          FROM prr_push_subscriptions;
        `;
        return (rows || []).map((r) => ({
          endpoint: r.endpoint,
          deviceId: r.device_id || "",
          username: r.username || "admin_prr",
          role: r.role || "full",
          subscription: typeof r.subscription === "string" ? JSON.parse(r.subscription) : r.subscription,
        }));
      }
    }
  } catch (err) {
    console.warn("listPushSubscriptions warning:", err);
  }
  const list = await getFallbackSubscriptions();
  return list.map((r) => ({
    endpoint: r.endpoint,
    deviceId: r.device_id || "",
    username: r.username || "admin_prr",
    role: r.role || "full",
    subscription: r.subscription,
  }));
}

async function resolveNtfyTopic() {
  if (process.env.OWNER_ANDROID_TOPIC) return process.env.OWNER_ANDROID_TOPIC.trim();
  try {
    const settings = await readStoredResortSettings();
    if (settings?.notifications?.androidTopic) {
      return String(settings.notifications.androidTopic).trim();
    }
  } catch {}
  return "";
}

/**
 * Dispatches an urgent push notification to all subscribed admin devices (Web Push:
 * Android Chrome, iOS Home Screen PWA, Desktop) AND ntfy.sh if an Android topic is configured.
 *
 * @param {{
 *   title: string,
 *   message: string,
 *   url?: string,
 *   tag?: string,
 *   fullAdminOnly?: boolean,
 *   actions?: Array<{ label?: string, title?: string, url?: string, action?: string }>
 * }} opts
 */
export async function dispatchAdminPushAlert({
  title,
  message,
  url = "/admin",
  tag = "prr-booking-alert",
  fullAdminOnly = false,
  actions = [],
}) {
  let webPushDelivered = 0;
  let webPushTotal = 0;
  let ntfyDelivered = false;

  // 1. Web Push delivery to subscribed admin browsers / installed PWAs
  try {
    const subs = await listPushSubscriptions();
    const eligibleSubs = fullAdminOnly
      ? subs.filter((s) => s.role === "full")
      : subs.filter((s) => s.role === "full" || s.role === "viewer");
    webPushTotal = eligibleSubs.length;

    if (eligibleSubs.length > 0) {
      const vapid = await getOrCreateVapidKeys();
      const contactEmail = process.env.NOTIFY_EMAIL || "admin@example.com";
      webpush.setVapidDetails(`mailto:${contactEmail}`, vapid.publicKey, vapid.privateKey);

      const payload = JSON.stringify({
        title: title || "Your Property Alert",
        body: message || "",
        url: url || "/admin",
        tag,
        timestamp: Date.now(),
        actions: Array.isArray(actions) ? actions.slice(0, 2) : [],
      });

      const results = await Promise.allSettled(
        eligibleSubs.map(async (item) => {
          try {
            await webpush.sendNotification(item.subscription, payload, {
              TTL: 86400,
              urgency: "high",
            });
            return true;
          } catch (err) {
            // Clean up expired / unsubscribed push endpoints (404 or 410)
            if (err?.statusCode === 404 || err?.statusCode === 410) {
              await removePushSubscription(item.endpoint).catch(() => {});
            }
            throw err;
          }
        })
      );

      webPushDelivered = results.filter((r) => r.status === "fulfilled").length;
    }
  } catch (err) {
    console.warn("Web Push dispatch warning:", err?.message || err);
  }

  // 2. Optional ntfy.sh delivery if owner configured an Android ntfy topic
  try {
    const topic = await resolveNtfyTopic();
    if (topic) {
      const res = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
        method: "POST",
        headers: {
          Title: (title || "Your Property Alert").replace(/[^\x20-\x7E]/g, "").trim() || "Your Property Alert",
          Priority: "urgent",
          Tags: "bell,hotel",
          Click: "https://example.com/admin",
        },
        body: message || "",
      });
      if (res && res.ok) {
        ntfyDelivered = true;
      }
    }
  } catch {
    // Best-effort external topic push
  }

  return {
    delivered: webPushDelivered > 0 || ntfyDelivered,
    webPushDelivered,
    webPushTotal,
    ntfyDelivered,
  };
}
