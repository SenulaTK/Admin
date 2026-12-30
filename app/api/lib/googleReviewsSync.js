import { RESORT_DATA } from "../../data/resortData";
import { readVercelGlobalConfigItem, writeVercelGlobalConfigItem } from "./bookingStore";
import { getDb, isNeonConfigured, initNeonSchema } from "./neonClient";

// Replace with your own Google Travel / Maps reviews URL if using Google Reviews sync
export const GOOGLE_ENTITY_REVIEWS_URL = "";

// Replace with your own Google Place Feature ID if using Google Reviews sync
export const GOOGLE_PLACE_FEATURE_ID = "0x0:0x0";

const SETTINGS_KEY = "googleReviews";
const RETRY_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours between failed retry attempts
const MAX_REVIEWS_TO_KEEP = 9;

export function googleReviewUrl(reviewId) {
  return `https://example.com/reviews?id=${reviewId}&place=${GOOGLE_PLACE_FEATURE_ID}`;
}

function formatMonthYear(timestampMs) {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function unescapeJsonString(raw) {
  try {
    return JSON.parse(`"${raw}"`);
  } catch {
    return raw
      .replace(/\\u0026/g, "&")
      .replace(/\\u003d/g, "=")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\");
  }
}

export function getMonthKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/**
 * Parses Google Hotels HTML response for rating summary and 5-star review highlights.
 * Deduplicates by Google review ID (keeping the longest excerpt) and sorts newest-first.
 */
export function parseGoogleReviewsFromHtml(html, { maxItems = MAX_REVIEWS_TO_KEEP } = {}) {
  if (!html || typeof html !== "string") {
    return { averageRating: null, totalReviews: null, items: [] };
  }

  // Extract overall rating & total reviews from Google review summary block if present
  let averageRating = null;
  let totalReviews = null;
  const summaryMatch = html.match(
    /Google review summary[\s\S]{0,1200}?>\s*([1-5](?:\.\d)?)\s*<[\s\S]{0,400}?>\s*([\d,]+)\s+reviews?\s*</i
  );
  if (summaryMatch) {
    const parsedAvg = Number(summaryMatch[1]);
    const parsedTotal = Number(summaryMatch[2].replace(/,/g, ""));
    if (Number.isFinite(parsedAvg) && parsedAvg >= 1 && parsedAvg <= 5) {
      averageRating = parsedAvg;
    }
    if (Number.isFinite(parsedTotal) && parsedTotal > 0) {
      totalReviews = parsedTotal;
    }
  }

  // Match embedded Google review tuples:
  // ["<reviewId>",<timestampMs>,null,["<author>","<avatar>"],0,<rating>,"<text>"
  const reviewPattern =
    /\["(C[\w-]{15,})",(\d{13}),null,\["((?:[^"\\]|\\.)*)","[^"]*"\],0,(\d),"((?:[^"\\]|\\.)*)"/g;

  const byId = new Map();
  let match;
  while ((match = reviewPattern.exec(html)) !== null) {
    const [, rid, tsRaw, rawAuthor, ratingRaw, rawText] = match;
    const rating = Number(ratingRaw);
    const timestampMs = Number(tsRaw);
    if (rating !== 5 || !Number.isFinite(timestampMs)) continue;

    const author = unescapeJsonString(rawAuthor).trim();
    const review = unescapeJsonString(rawText).trim();
    if (!author || review.length < 10) continue;

    const existing = byId.get(rid);
    if (!existing || review.length > existing.review.length) {
      byId.set(rid, {
        id: rid,
        author,
        rating: 5,
        date: formatMonthYear(timestampMs),
        timestampMs,
        review,
        source: "Google",
        sourceUrl: googleReviewUrl(rid),
      });
    }
  }

  const items = Array.from(byId.values())
    .sort((a, b) => b.timestampMs - a.timestampMs)
    .slice(0, maxItems);

  return { averageRating, totalReviews, items };
}

export async function fetchLatestFiveStarReviews({
  fetchImpl = globalThis.fetch,
  maxItems = MAX_REVIEWS_TO_KEEP,
} = {}) {
  if (typeof fetchImpl !== "function") {
    throw new Error("Fetch API is unavailable.");
  }

  const res = await fetchImpl(GOOGLE_ENTITY_REVIEWS_URL, {
    method: "GET",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
    },
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Google reviews fetch failed with HTTP ${res.status}`);
  }

  const html = await res.text();
  return parseGoogleReviewsFromHtml(html, { maxItems });
}

export function isMonthlyRefreshDue(stored, now = new Date()) {
  if (!stored || !Array.isArray(stored.items) || stored.items.length === 0) {
    return true;
  }
  if (!stored.lastSyncedAt) {
    return true;
  }

  const currentMonth = getMonthKey(now);
  const syncedMonth = stored.syncedMonth || getMonthKey(stored.lastSyncedAt);
  if (syncedMonth === currentMonth) {
    return false;
  }

  // Respect cooldown after a failed attempt so we don't hammer Google on every request
  if (stored.lastAttemptAt) {
    const lastAttemptMs = new Date(stored.lastAttemptAt).getTime();
    if (Number.isFinite(lastAttemptMs) && now.getTime() - lastAttemptMs < RETRY_COOLDOWN_MS) {
      return false;
    }
  }

  return true;
}

export async function readStoredGoogleReviews() {
  if (isNeonConfigured()) {
    try {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        const rows = await sql`SELECT value FROM prr_settings WHERE key = ${SETTINGS_KEY} LIMIT 1`;
        if (rows?.[0]?.value && typeof rows[0].value === "object") {
          return rows[0].value;
        }
      }
    } catch (neonErr) {
      console.warn("Neon googleReviews read warning:", neonErr?.message || neonErr);
    }
  }
  return await readVercelGlobalConfigItem(SETTINGS_KEY);
}

export async function writeStoredGoogleReviews(payload) {
  let savedToNeon = false;
  if (isNeonConfigured()) {
    try {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        await sql`
          INSERT INTO prr_settings (key, value, updated_at)
          VALUES (${SETTINGS_KEY}, ${JSON.stringify(payload)}::jsonb, NOW())
          ON CONFLICT (key) DO UPDATE SET
            value = EXCLUDED.value,
            updated_at = NOW();
        `;
        savedToNeon = true;
      }
    } catch (neonErr) {
      console.warn("Neon googleReviews write warning:", neonErr?.message || neonErr);
    }
  }

  const savedToEdgeConfig = await writeVercelGlobalConfigItem(SETTINGS_KEY, payload);
  return { savedToNeon, savedToEdgeConfig };
}

export function getFallbackReviewsData() {
  return {
    averageRating: RESORT_DATA.googleReviews?.averageRating ?? 4.9,
    totalReviews: RESORT_DATA.googleReviews?.totalReviews ?? 165,
    placeUrl: RESORT_DATA.googleReviews?.placeUrl ?? "https://example.com/reviews",
    items: Array.isArray(RESORT_DATA.googleReviews?.items) ? RESORT_DATA.googleReviews.items : [],
    lastSyncedAt: null,
    syncedMonth: null,
    syncSource: "static_fallback",
  };
}

/**
 * Syncs 5-star reviews from Google if a monthly refresh is due (or force=true),
 * replacing the old cached items with the newly fetched 5-star reviews.
 */
export async function syncGoogleReviews({
  force = false,
  fetchImpl = globalThis.fetch,
  now = new Date(),
  maxItems = MAX_REVIEWS_TO_KEEP,
} = {}) {
  const stored = await readStoredGoogleReviews().catch(() => null);
  const fallback = getFallbackReviewsData();
  const baseData = stored && Array.isArray(stored.items) && stored.items.length > 0 ? stored : fallback;

  if (!force && !isMonthlyRefreshDue(stored, now)) {
    return {
      updated: false,
      reviewsData: baseData,
      persistence: null,
    };
  }

  const attemptIso = now.toISOString();
  try {
    const fetched = await fetchLatestFiveStarReviews({ fetchImpl, maxItems });

    if (!fetched.items || fetched.items.length === 0) {
      const failedRecord = {
        ...baseData,
        lastAttemptAt: attemptIso,
        lastError: "No 5-star reviews found in Google response.",
      };
      await writeStoredGoogleReviews(failedRecord).catch(() => {});
      return {
        updated: false,
        reviewsData: failedRecord,
        error: failedRecord.lastError,
      };
    }

    const updatedPayload = {
      averageRating: fetched.averageRating ?? baseData.averageRating ?? 4.9,
      totalReviews: fetched.totalReviews ?? baseData.totalReviews ?? 165,
      placeUrl: baseData.placeUrl || "https://example.com/reviews",
      items: fetched.items,
      lastSyncedAt: attemptIso,
      lastAttemptAt: attemptIso,
      syncedMonth: getMonthKey(now),
      syncSource: "google_live",
      lastError: null,
    };

    const persistence = await writeStoredGoogleReviews(updatedPayload);
    return {
      updated: true,
      reviewsData: updatedPayload,
      persistence,
    };
  } catch (err) {
    const errorMsg = err?.message || "Failed to fetch live Google reviews.";
    const failedRecord = {
      ...baseData,
      lastAttemptAt: attemptIso,
      lastError: errorMsg,
    };
    await writeStoredGoogleReviews(failedRecord).catch(() => {});
    return {
      updated: false,
      reviewsData: failedRecord,
      error: errorMsg,
    };
  }
}
