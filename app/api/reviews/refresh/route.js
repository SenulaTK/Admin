import { NextResponse } from "next/server";
import { syncGoogleReviews } from "../../lib/googleReviewsSync";
import { verifyFullAdminPasscode, extractAdminCredential, checkRateLimit } from "../../lib/adminAuth";
import { apiError, ErrorCodes } from "../../lib/apiResponse";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const IS_PROD = process.env.NODE_ENV === "production" && process.env.TEST_MODE !== "true";

function isAuthorizedCronOrAdmin(request, body = null) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization") || "";
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  // Only allow bare x-vercel-cron header outside production when CRON_SECRET is unset
  if (!IS_PROD && !cronSecret && request.headers.get("x-vercel-cron") === "1") {
    const rl = checkRateLimit("cron_reviews_refresh", 5, 60_000);
    return rl.allowed;
  }

  const passcode = extractAdminCredential(request, body);
  return verifyFullAdminPasscode(passcode);
}

async function handleRefresh(request) {
  const body = request.method === "POST" ? (await request.json().catch(() => null)) || {} : null;

  if (!isAuthorizedCronOrAdmin(request, body)) {
    return apiError(ErrorCodes.UNAUTHORIZED, "Unauthorized review refresh request.", 401);
  }

  const result = await syncGoogleReviews({ force: true });
  return NextResponse.json({
    success: true,
    updated: result.updated,
    count: result.reviewsData?.items?.length || 0,
    syncedMonth: result.reviewsData?.syncedMonth || null,
    lastSyncedAt: result.reviewsData?.lastSyncedAt || null,
    ...(result.error ? { warning: result.error } : {}),
  });
}

// GET /api/reviews/refresh - Triggered monthly by Vercel Cron
export async function GET(request) {
  try {
    return await handleRefresh(request);
  } catch (error) {
    console.error("Reviews Cron GET Error:", error);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to refresh reviews.", 500);
  }
}

// POST /api/reviews/refresh - Triggered manually by Full Admin
export async function POST(request) {
  try {
    return await handleRefresh(request);
  } catch (error) {
    console.error("Reviews Refresh POST Error:", error);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to refresh reviews.", 500);
  }
}
