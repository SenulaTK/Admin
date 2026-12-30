import { NextResponse } from "next/server";
import {
  verifyAnyAdminPasscode,
  verifyAdminSessionToken,
  extractAdminCredential,
} from "../../lib/adminAuth";
import {
  getOrCreateVapidKeys,
  savePushSubscription,
  removePushSubscription,
  listPushSubscriptions,
} from "../../lib/pushService";
import { apiError, ErrorCodes } from "../../lib/apiResponse";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// GET /api/notifications/push - Return VAPID public key + active subscription count for admin/viewer
export async function GET(request) {
  const cred = extractAdminCredential(request);
  if (!verifyAnyAdminPasscode(cred)) {
    return apiError(ErrorCodes.UNAUTHORIZED, "Unauthorized.", 401);
  }
  const session = verifyAdminSessionToken(cred);
  if (session?.role === "visitor") {
    return apiError(ErrorCodes.FORBIDDEN, "Visitor accounts cannot subscribe to admin push alerts.", 403);
  }

  try {
    const vapid = await getOrCreateVapidKeys();
    const subs = await listPushSubscriptions();
    return NextResponse.json({
      success: true,
      publicKey: vapid.publicKey,
      subscriptionCount: subs.length,
    });
  } catch (err) {
    console.error("Push GET Error:", err);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to load push configuration.", 500);
  }
}

// POST /api/notifications/push - Register a device's Web Push subscription
export async function POST(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const cred = extractAdminCredential(request, body);
    if (!verifyAnyAdminPasscode(cred)) {
      return apiError(ErrorCodes.UNAUTHORIZED, "Unauthorized.", 401);
    }
    const session = verifyAdminSessionToken(cred);
    if (session?.role === "visitor") {
      return apiError(ErrorCodes.FORBIDDEN, "Visitor accounts cannot subscribe to admin push alerts.", 403);
    }

    const { subscription, deviceId } = body;
    if (!subscription || !subscription.endpoint) {
      return apiError(ErrorCodes.INVALID_PAYLOAD, "Missing Web Push subscription payload.", 400);
    }

    const saved = await savePushSubscription({
      subscription,
      deviceId: deviceId || session?.deviceId || "",
      username: session?.username || "admin_prr",
      role: session?.role || "full",
    });

    return NextResponse.json({
      success: true,
      endpoint: saved.endpoint,
    });
  } catch (err) {
    console.error("Push POST Error:", err);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to save push subscription.", 500);
  }
}

// DELETE /api/notifications/push - Unregister a device's Web Push subscription
export async function DELETE(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const cred = extractAdminCredential(request, body);
    if (!verifyAnyAdminPasscode(cred)) {
      return apiError(ErrorCodes.UNAUTHORIZED, "Unauthorized.", 401);
    }

    const target = body.endpoint || body.deviceId;
    if (!target) {
      return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Missing endpoint or deviceId.", 400);
    }

    await removePushSubscription(target);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Push DELETE Error:", err);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to remove push subscription.", 500);
  }
}
