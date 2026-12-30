import { NextResponse } from "next/server";
import { syncGoogleReviews } from "../lib/googleReviewsSync";
import { verifyFullAdminPasscode, extractAdminCredential } from "../lib/adminAuth";
import { apiError, ErrorCodes } from "../lib/apiResponse";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// GET /api/reviews - Returns stored 5-star Google reviews and auto-refreshes once per calendar month
export async function GET() {
  try {
    const result = await syncGoogleReviews({ force: false });
    return NextResponse.json(
      {
        success: true,
        updated: result.updated,
        reviews: result.reviewsData,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (error) {
    console.error("Reviews GET Error:", error);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to load reviews.", 500);
  }
}

// POST /api/reviews - Force-refresh 5-star Google reviews (Full Admin only)
export async function POST(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const passcode = extractAdminCredential(request, body);

    if (!verifyFullAdminPasscode(passcode)) {
      return apiError(
        ErrorCodes.UNAUTHORIZED,
        "Unauthorized: Full admin authentication required to refresh reviews.",
        401
      );
    }

    const result = await syncGoogleReviews({ force: true });
    return NextResponse.json({
      success: true,
      updated: result.updated,
      reviews: result.reviewsData,
      persistence: result.persistence || null,
      ...(result.error ? { warning: result.error } : {}),
    });
  } catch (error) {
    console.error("Reviews POST Error:", error);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to refresh reviews.", 500);
  }
}
