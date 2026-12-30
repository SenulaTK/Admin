import { NextResponse } from "next/server";
import { getUnifiedStore, saveUnifiedStore } from "../lib/bookingStore";
import {
  verifyFullAdminPasscode,
  verifyNotificationPollPasscode,
  isFullAdminPollPasscode,
  verifyAdminSessionToken,
  extractAdminCredential,
} from "../lib/adminAuth";
import { dispatchAdminPushAlert } from "../lib/pushService";
import { apiError, ErrorCodes } from "../lib/apiResponse";
import { readStoredResortSettings } from "../settings/route";

export async function resolveAndroidTopic() {
  if (process.env.OWNER_ANDROID_TOPIC) return process.env.OWNER_ANDROID_TOPIC;
  try {
    const settings = await readStoredResortSettings();
    if (settings?.notifications?.androidTopic) {
      return settings.notifications.androidTopic;
    }
  } catch (e) {
    // fallback
  }
  return "";
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

function isTestAlertNotification(n) {
  if (!n) return false;
  const idStr = String(n.id || "");
  const titleStr = String(n.title || "");
  const tags = Array.isArray(n.tags) ? n.tags : [];
  return (
    n.type === "test_alert" ||
    n.rawPayload?.type === "test_alert" ||
    n.raw_payload?.type === "test_alert" ||
    idStr.startsWith("test_notif_") ||
    tags.includes("test_alert") ||
    /\b(Admin|Android)?\s*Test Alert\b/i.test(titleStr)
  );
}

// GET /api/notifications - Return list of active notifications + confirmed IDs from Neon Postgres / unified store
export async function GET(request) {
  const cred = extractAdminCredential(request);
  if (!verifyNotificationPollPasscode(cred)) {
    return apiError(ErrorCodes.UNAUTHORIZED, "Unauthorized.", 401);
  }
  const session = verifyAdminSessionToken(cred);
  if (session?.role === "visitor") {
    return apiError(ErrorCodes.FORBIDDEN, "Forbidden: Visitor accounts cannot access Live Inbox.", 403);
  }
  try {
    const activeTopic = await resolveAndroidTopic();
    let dbNotifications = [];
    let isDbAvailable = false;

    // 1. Try fetching directly from Neon Postgres
    try {
      const { getDb, isNeonConfigured, initNeonSchema } = await import("../lib/neonClient");
      if (isNeonConfigured()) {
        await initNeonSchema();
        const sql = getDb();
        if (sql) {
          const rows = await sql`
            SELECT 
              n.id,
              n.booking_id,
              n.title,
              n.message,
              n.priority,
              n.tags,
              n.actions,
              n.is_read,
              n.is_confirmed,
              n.is_dismissed,
              n.raw_payload,
              EXTRACT(EPOCH FROM n.created_at)::BIGINT AS time,
              n.created_at,
              b.status AS booking_status
            FROM prr_notifications n
            LEFT JOIN prr_bookings b ON b.id = n.booking_id
            WHERE n.is_dismissed = false
            ORDER BY n.created_at DESC
            LIMIT 100;
          `;
          dbNotifications = (rows || []).map((r) => {
            const parsedTags = Array.isArray(r.tags) ? r.tags : [];
            const isTest = isTestAlertNotification({
              id: r.id,
              title: r.title,
              tags: parsedTags,
              raw_payload: r.raw_payload,
            });
            const joinedStatus =
              r.booking_status && typeof r.booking_status === "string"
                ? r.booking_status.trim().toLowerCase()
                : "";
            const resolvedStatus = isTest
              ? "test_alert"
              : joinedStatus || r.raw_payload?.status || (r.is_confirmed ? "confirmed" : "pending");
            const resolvedConfirmed = isTest
              ? false
              : joinedStatus
              ? joinedStatus === "confirmed" || joinedStatus === "completed"
              : resolvedStatus === "cancelled"
              ? false
              : Boolean(r.is_confirmed);
            return {
              id: r.id,
              time: Number(r.time || Date.now() / 1000),
              event: "message",
              topic: activeTopic,
              title: r.title,
              message: r.message,
              priority: r.priority === "urgent" ? 5 : 3,
              tags: parsedTags,
              actions: Array.isArray(r.actions) ? r.actions : [],
              type: isTest ? "test_alert" : r.raw_payload?.type || undefined,
              isConfirmed: resolvedConfirmed,
              isRead: Boolean(r.is_read),
              bookingId: isTest ? null : r.booking_id,
              status: resolvedStatus,
              rawPayload: r.raw_payload || null,
            };
          });
          isDbAvailable = true;
        }
      }
    } catch (dbErr) {
      console.warn("Neon notifications query warning:", dbErr);
    }

    // Fast-path: When Neon returns rows, return directly without calling getUnifiedStore()
    if (isDbAvailable && dbNotifications.length > 0) {
      const isFullCaller = isFullAdminPollPasscode(cred);
      const visibleNotifications = isFullCaller
        ? dbNotifications
        : dbNotifications.filter(
            (n) =>
              !(
                String(n.id || "").startsWith("devreq_") ||
                (Array.isArray(n.tags) && n.tags.includes("device_request"))
              )
          );
      const confirmedSet = new Set();
      visibleNotifications.forEach((n) => {
        if (n.isConfirmed && !isTestAlertNotification(n)) {
          if (n.id) confirmedSet.add(n.id);
          if (n.bookingId) confirmedSet.add(n.bookingId);
        }
      });

      return NextResponse.json(
        {
          success: true,
          notifications: visibleNotifications,
          confirmedNotifications: Array.from(confirmedSet),
          total: visibleNotifications.length,
          topic: activeTopic,
          source: "neon_database",
        },
        {
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
          },
        }
      );
    }

    // Fallback: Fetch unified store only if Neon is unavailable or returned 0 notifications
    const store = await getUnifiedStore({ forceRefresh: true });
    const confirmedSet = new Set(store.confirmedNotifications || []);
    const dismissedSet = new Set(store.dismissedNotifications || []);

    let activeNotifications = [];

    // Direct synthesis from stored bookings (ntfy.sh disabled)
    let rawMessages = [];

    // If no external ntfy messages, synthesize notifications from stored bookings
    if (rawMessages.length === 0 && Array.isArray(store.bookings)) {
      rawMessages = store.bookings.slice(0, 30).map((b) => {
        const guestName = b.guest?.fullName || b.guestName || "Guest";
        const phone = b.guest?.phone || b.phone || "";
        const checkIn = b.stay?.checkIn || b.checkIn || "";
        const checkOut = b.stay?.checkOut || b.checkOut || "";
        const nights = b.stay?.nights || 1;
        const totalPrice = Number(b.pricing?.totalPrice ?? b.totalPrice ?? 0);
        const rawRooms =
          Array.isArray(b.rooms) && b.rooms.length > 0
            ? b.rooms
            : Array.isArray(b.allocatedRooms) && b.allocatedRooms.length > 0
            ? b.allocatedRooms.map((r) => ({
                cabanaId: Number(r),
                type: Number(r) <= 4 ? "Triple" : Number(r) === 5 ? "Quadruple" : "Family",
                adults: Number(r) <= 4 ? 2 : Number(r) === 5 ? 3 : 4,
                children6to11: 0,
                childrenUnder5: 0,
              }))
            : [];
        const cabanaLines = rawRooms.map((r, idx) => {
          const adults = Number(r.adults || 2);
          const kids6to11 = Number(r.children6to11 || 0);
          const kidsUnder5 = Number(r.childrenUnder5 || 0);
          const totalPeople = adults + kids6to11 + kidsUnder5;
          const occLabel =
            r.type === "Triple" || r.type === "Double" || !r.type
              ? totalPeople <= 2
                ? "Double"
                : "Triple"
              : r.type;
          return `Cabana ${idx + 1} (${occLabel}): ${adults} Adults${
            kids6to11 ? `, ${kids6to11} Kids 6-11` : ""
          }${kidsUnder5 ? `, ${kidsUnder5} Kids 0-5` : ""}`;
        });
        const cabanasText = `Cabana(s): ${cabanaLines.length}\n${cabanaLines.join("\n")}`;
        return {
          id: `book_notif_${b.id}`,
          bookingId: b.id,
          time: Math.floor(new Date(b.createdAt || Date.now()).getTime() / 1000),
          event: "message",
          topic: activeTopic,
          title: `Booking: ${guestName} (Rs. ${totalPrice.toLocaleString()} LKR)`,
          message: `📋 Ref: ${b.id}\n👤 Guest: ${guestName} (${phone})\n📅 Stay: ${checkIn} ➔ ${checkOut} (${nights} nights)\n⛺ ${cabanasText}\n💰 Total: Rs. ${totalPrice.toLocaleString()} LKR`,
          priority: 5,
          tags: ["bell", "hotel"],
          status: b.status || "pending",
          isConfirmed:
            b.status === "confirmed" ||
            confirmedSet.has(`book_notif_${b.id}`) ||
            confirmedSet.has(b.id),
        };
      });
    }

    if (Array.isArray(store.notifications) && store.notifications.length > 0) {
      rawMessages = [...store.notifications, ...rawMessages];
    }

    activeNotifications = rawMessages
      .filter((m) => !dismissedSet.has(m.id) && (!m.bookingId || !dismissedSet.has(m.bookingId)))
      .map((m) => {
        const isTest = isTestAlertNotification(m);
        return {
          ...m,
          ...(isTest ? { type: "test_alert", bookingId: null, status: "test_alert" } : {}),
          isConfirmed: isTest
            ? false
            : Boolean(
                m.isConfirmed ||
                  confirmedSet.has(m.id) ||
                  (m.bookingId && confirmedSet.has(m.bookingId))
              ),
        };
      })
      .sort((a, b) => (b.time || 0) - (a.time || 0));

    return NextResponse.json({
      success: true,
      notifications: activeNotifications,
      confirmedNotifications: Array.from(confirmedSet),
      bookings: store.bookings || [],
      total: activeNotifications.length,
      topic: activeTopic,
      source: "unified_store",
    });
  } catch (error) {
    console.error("Notifications GET Error:", error);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to retrieve notifications.", 500);
  }
}

// DELETE /api/notifications - Delete a notification with protection & confirmation
export async function DELETE(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const searchParams = request.nextUrl?.searchParams || new URL(request.url).searchParams;
    const id = body.id || searchParams.get("id");
    const deleteAll = body.deleteAll ?? searchParams.get("deleteAll") === "true";
    const passcode = extractAdminCredential(request, body);

    if (!verifyFullAdminPasscode(passcode)) {
      return apiError(
        ErrorCodes.UNAUTHORIZED,
        "Unauthorized: Invalid management passcode or View-Only account cannot delete notifications.",
        401
      );
    }

    // 1. Mark as dismissed in Neon Postgres if configured
    try {
      const { getDb, isNeonConfigured } = await import("../lib/neonClient");
      if (isNeonConfigured()) {
        const sql = getDb();
        if (sql) {
          if (deleteAll) {
            await sql`UPDATE prr_notifications SET is_dismissed = true;`;
          } else if (id) {
            await sql`UPDATE prr_notifications SET is_dismissed = true WHERE id = ${id} OR booking_id = ${id};`;
          }
        }
      }
    } catch (neonDelErr) {
      console.warn("Neon notification delete warning:", neonDelErr);
    }

    // 2. Also persist dismissed state into unified store for seamless dual-persistence
    const store = await getUnifiedStore({ forceRefresh: true });
    const dismissedSet = new Set(store.dismissedNotifications || []);

    if (deleteAll) {
      if (Array.isArray(store.bookings)) {
        store.bookings.forEach((b) => {
          dismissedSet.add(b.id);
          dismissedSet.add(`notif_${b.id}`);
          dismissedSet.add(`book_notif_${b.id}`);
          if (b.notifId) dismissedSet.add(b.notifId);
        });
      }
    } else if (id) {
      dismissedSet.add(id);
    }

    const updatedDismissedArray = Array.from(dismissedSet);
    await saveUnifiedStore(
      {
        dismissedNotifications: updatedDismissedArray,
      },
      store
    );

    return NextResponse.json({
      success: true,
      deletedId: id || "all",
      dismissedCount: updatedDismissedArray.length,
    });
  } catch (error) {
    console.error("Notifications DELETE Error:", error);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to delete notification.", 500);
  }
}

// POST /api/notifications - Send test notification to owner's phones (Android APK, Web Push PWA, & ntfy)
export async function POST(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const { message, title } = body;
    const passcode = extractAdminCredential(request, body);

    if (!verifyFullAdminPasscode(passcode)) {
      return apiError(
        ErrorCodes.UNAUTHORIZED,
        "Unauthorized: Admin privileges required to dispatch notifications.",
        401
      );
    }

    const alertTitle = title || "🔔 Your Property - Test Alert";
    const alertBody =
      message ||
      "Test push notification dispatched from Resort Admin Portal. Your phone is successfully connected!";
    const notifId = `test_notif_${Date.now()}`;
    let dbStored = false;

    // 1. Persist to prr_notifications so Android APK background service & open Admin tabs immediately ring
    try {
      const { getDb, isNeonConfigured, initNeonSchema } = await import("../lib/neonClient");
      if (isNeonConfigured()) {
        await initNeonSchema();
        const sql = getDb();
        if (sql) {
          await sql`
            INSERT INTO prr_notifications (
              id, booking_id, title, message, priority, tags, actions, is_read, is_confirmed, is_dismissed, raw_payload, created_at
            ) VALUES (
              ${notifId},
              ${null},
              ${alertTitle},
              ${alertBody},
              'urgent',
              ${JSON.stringify(["bell", "test_alert"])}::jsonb,
              ${JSON.stringify([{ label: "Open Admin", url: "https://example.com/admin" }])}::jsonb,
              false,
              false,
              false,
              ${JSON.stringify({ type: "test_alert" })}::jsonb,
              NOW()
            );
          `;
          dbStored = true;
        }
      }
    } catch (dbErr) {
      console.warn("Test notification DB store warning:", dbErr);
    }

    if (!dbStored) {
      try {
        const store = await getUnifiedStore({ forceRefresh: true });
        const existing = Array.isArray(store.notifications) ? store.notifications : [];
        store.notifications = [
          {
            id: notifId,
            bookingId: null,
            type: "test_alert",
            time: Math.floor(Date.now() / 1000),
            event: "message",
            title: alertTitle,
            message: alertBody,
            priority: 5,
            tags: ["bell", "test_alert"],
            isConfirmed: false,
            isRead: false,
            status: "test_alert",
          },
          ...existing,
        ].slice(0, 100);
        await saveUnifiedStore({ notifications: store.notifications }, store);
        dbStored = true;
      } catch {}
    }

    // 2. Dispatch real-time Web Push to subscribed phones/browsers + ntfy topic if configured
    const pushRes = await dispatchAdminPushAlert({
      title: alertTitle,
      message: alertBody,
      url: "/admin",
      tag: notifId,
    });

    return NextResponse.json({
      success: true,
      delivered: Boolean(pushRes.delivered || dbStored),
      webPushDelivered: pushRes.webPushDelivered,
      webPushTotal: pushRes.webPushTotal,
      ntfyDelivered: pushRes.ntfyDelivered,
      apkQueued: dbStored,
      title: alertTitle,
      message: alertBody,
    });
  } catch (error) {
    console.error("Notifications POST Error:", error);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to send notification.", 500);
  }
}

