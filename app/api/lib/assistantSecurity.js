import crypto from "crypto";
import { getDb, isNeonConfigured, initNeonSchema } from "./neonClient";
import { detectSensitivePII } from "../../utils/piiGuard";

export { detectSensitivePII };

const TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

// Process-local fallback stores (used only when Neon is unavailable / in unit tests)
const memAttempts = new Map();
const memRequests = new Map();

function getSigningSecret() {
  return (
    process.env.AI_VERIFY_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.ADMIN_MASTER_PASSWORD ||
    "prr-dev-only-ai-verify-secret"
  );
}

/**
 * Normalizes a guest's registered name for comparison (lowercase, trimmed,
 * punctuation stripped, whitespace collapsed).
 */
export function normalizeName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s\u0D80-\u0DFF\u0B80-\u0BFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts only digits from a phone string and returns the last 4 digits.
 */
export function extractLast4Digits(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : "";
}

/**
 * Masks a phone number so only the last 4 digits remain visible.
 */
export function maskPhone(phone) {
  const last4 = extractLast4Digits(phone);
  if (!last4) return "****";
  return `**** ${last4}`;
}

/**
 * Produces a strictly PII-free summary of a booking safe to pass to the AI model or client.
 * Never exposes full phone, email, NIC/passport, or internal admin notes.
 */
export function maskBookingForLLM(booking) {
  if (!booking) return null;
  const fullName = String(booking.guest?.fullName || "").trim();
  const firstName = fullName.split(/\s+/)[0] || "Guest";
  const rooms = Array.isArray(booking.rooms)
    ? booking.rooms.map((r) => ({
        cabanaId: r.cabanaId ?? null,
        type: r.type || "Triple",
        adults: Number(r.adults || 0),
        children6to11: Number(r.children6to11 || 0),
        childrenUnder5: Number(r.childrenUnder5 || 0),
      }))
    : [];

  return {
    bookingId: booking.id,
    firstName,
    maskedPhone: maskPhone(booking.guest?.phone),
    status: booking.status || "pending",
    checkIn: booking.stay?.checkIn || "",
    checkOut: booking.stay?.checkOut || "",
    nights: Number(booking.stay?.nights || 1),
    totalPax: Number(booking.stay?.totalPax || 0),
    mealPlan: booking.package?.mealPlan || "BB",
    extraOption: booking.package?.extraOption || "None",
    allocatedRooms: Array.isArray(booking.allocatedRooms) ? booking.allocatedRooms : [],
    rooms,
    totalPrice: Number(booking.pricing?.totalPrice || 0),
    currency: "LKR",
  };
}

/**
 * Creates an HMAC-SHA256 signed verification token bound to a specific bookingId (15 min TTL).
 */
export function createVerificationToken({ bookingId, method = "id_name_phone4" }) {
  const payload = {
    bookingId: String(bookingId || "").trim().toUpperCase(),
    method,
    exp: Date.now() + TOKEN_TTL_MS,
    nonce: crypto.randomBytes(8).toString("hex"),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

/**
 * Verifies an HMAC-SHA256 verification token and enforces expiration.
 * Returns { valid: true, bookingId, method } or { valid: false, error }.
 */
export function verifyVerificationToken(token, expectedBookingId = null) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return { valid: false, error: "Invalid verification session." };
  }
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) {
    return { valid: false, error: "Invalid verification session." };
  }
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, error: "Verification signature mismatch." };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return { valid: false, error: "Malformed verification token." };
  }

  if (!payload?.bookingId || !payload?.exp || Date.now() > Number(payload.exp)) {
    return { valid: false, error: "Verification session expired. Please verify again." };
  }
  if (expectedBookingId && String(expectedBookingId).trim().toUpperCase() !== payload.bookingId) {
    return { valid: false, error: "Verification token does not match this booking ID." };
  }

  return {
    valid: true,
    bookingId: payload.bookingId,
    method: payload.method || "id_name_phone4",
  };
}

/**
 * Returns whether the given lockout key (IP or booking ID) is currently locked.
 */
export async function checkVerificationLockout(key) {
  const safeKey = String(key || "").slice(0, 150);
  const now = Date.now();

  if (isNeonConfigured()) {
    try {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        const rows = await sql`
          SELECT failed_count, locked_until FROM prr_ai_verification_attempts WHERE key = ${safeKey}
        `;
        if (rows?.length) {
          const lockedUntil = rows[0].locked_until ? new Date(rows[0].locked_until).getTime() : 0;
          if (lockedUntil > now) {
            return { locked: true, retryAfterSec: Math.ceil((lockedUntil - now) / 1000) };
          }
          return { locked: false };
        }
      }
    } catch {
      // fall through to memory fallback
    }
  }

  const entry = memAttempts.get(safeKey);
  if (entry && entry.lockedUntil && entry.lockedUntil > now) {
    return { locked: true, retryAfterSec: Math.ceil((entry.lockedUntil - now) / 1000) };
  }
  return { locked: false };
}

/**
 * Increments failed verification attempts for key; locks for 15 minutes at 5 failures.
 */
export async function recordFailedVerification(key) {
  const safeKey = String(key || "").slice(0, 150);
  const now = Date.now();
  const prev = memAttempts.get(safeKey) || { failedCount: 0, lockedUntil: 0 };
  const nextCount = (prev.lockedUntil && prev.lockedUntil > now ? prev.failedCount : prev.failedCount) + 1;
  const lockedUntilMs = nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0;
  memAttempts.set(safeKey, { failedCount: nextCount, lockedUntil: lockedUntilMs });

  if (isNeonConfigured()) {
    try {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        const lockedIso = lockedUntilMs ? new Date(lockedUntilMs).toISOString() : null;
        await sql`
          INSERT INTO prr_ai_verification_attempts (key, failed_count, locked_until, updated_at)
          VALUES (${safeKey}, ${nextCount}, ${lockedIso}, NOW())
          ON CONFLICT (key) DO UPDATE SET
            failed_count = prr_ai_verification_attempts.failed_count + 1,
            locked_until = CASE
              WHEN prr_ai_verification_attempts.failed_count + 1 >= ${MAX_FAILED_ATTEMPTS}
              THEN NOW() + INTERVAL '15 minutes'
              ELSE NULL
            END,
            updated_at = NOW()
        `;
      }
    } catch {
      // memory fallback already updated
    }
  }

  return { failedCount: nextCount, locked: Boolean(lockedUntilMs) };
}

/**
 * Clears failed verification attempts after a successful match.
 */
export async function clearVerificationAttempts(key) {
  const safeKey = String(key || "").slice(0, 150);
  memAttempts.delete(safeKey);
  if (isNeonConfigured()) {
    try {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        await sql`DELETE FROM prr_ai_verification_attempts WHERE key = ${safeKey}`;
      }
    } catch {
      // ignore
    }
  }
}

/**
 * Reset in-memory fallback state (for unit tests only).
 */
export function _resetAssistantSecurityMemoryForTests() {
  memAttempts.clear();
  memRequests.clear();
}

/**
 * Persists a new guest AI change/cancellation request (pending_review) and supersedes
 * any older pending_review request of the same booking_id + request_type.
 */
export async function saveAiChangeRequest(record) {
  // Supersede older pending_review in memory
  for (const [id, existing] of memRequests.entries()) {
    if (
      existing.bookingId === record.bookingId &&
      existing.requestType === record.requestType &&
      existing.status === "pending_review"
    ) {
      memRequests.set(id, { ...existing, status: "superseded" });
    }
  }
  memRequests.set(record.id, { ...record });

  if (isNeonConfigured()) {
    try {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        await sql`
          UPDATE prr_ai_change_requests
          SET status = 'superseded'
          WHERE booking_id = ${record.bookingId}
            AND request_type = ${record.requestType}
            AND status = 'pending_review'
        `;
        await sql`
          INSERT INTO prr_ai_change_requests (
            id, booking_id, request_type, status,
            current_snapshot, requested_changes, price_delta,
            guest_reason, verification_method, requester_ip_hint, created_at
          ) VALUES (
            ${record.id},
            ${record.bookingId},
            ${record.requestType},
            ${record.status || "pending_review"},
            ${JSON.stringify(record.currentSnapshot || {})}::jsonb,
            ${JSON.stringify(record.requestedChanges || {})}::jsonb,
            ${Number(record.priceDelta || 0)},
            ${record.guestReason || ""},
            ${record.verificationMethod || "id_name_phone4"},
            ${record.requesterIpHint || ""},
            ${record.createdAt || new Date().toISOString()}
          )
        `;
      }
    } catch (err) {
      console.warn("[AI ChangeRequest] DB write warning:", err?.message || err);
    }
  }

  return record;
}

function mapDbRowToRequest(row) {
  if (!row) return null;
  return {
    id: row.id,
    bookingId: row.booking_id || row.bookingId,
    requestType: row.request_type || row.requestType,
    status: row.status || "pending_review",
    currentSnapshot: row.current_snapshot || row.currentSnapshot || {},
    requestedChanges: row.requested_changes || row.requestedChanges || {},
    priceDelta: Number(row.price_delta ?? row.priceDelta ?? 0),
    guestReason: row.guest_reason || row.guestReason || "",
    verificationMethod: row.verification_method || row.verificationMethod || "id_name_phone4",
    requesterIpHint: row.requester_ip_hint || row.requesterIpHint || "",
    createdAt: row.created_at || row.createdAt || "",
    reviewedAt: row.reviewed_at || row.reviewedAt || null,
    reviewedBy: row.reviewed_by || row.reviewedBy || null,
    adminNote: row.admin_note || row.adminNote || "",
  };
}

/**
 * Lists AI change/cancellation requests (pending_review first, newest first).
 */
export async function listAiChangeRequests() {
  if (isNeonConfigured()) {
    try {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        const rows = await sql`
          SELECT * FROM prr_ai_change_requests
          ORDER BY CASE WHEN status = 'pending_review' THEN 0 ELSE 1 END, created_at DESC
          LIMIT 100
        `;
        if (Array.isArray(rows) && rows.length > 0) {
          return rows.map(mapDbRowToRequest);
        }
      }
    } catch (err) {
      console.warn("[AI ChangeRequest] DB list warning:", err?.message || err);
    }
  }

  return Array.from(memRequests.values()).sort((a, b) => {
    if (a.status === "pending_review" && b.status !== "pending_review") return -1;
    if (a.status !== "pending_review" && b.status === "pending_review") return 1;
    return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  });
}

/**
 * Finds a single AI change request by ID.
 */
export async function getAiChangeRequestById(id) {
  if (isNeonConfigured()) {
    try {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        const rows = await sql`
          SELECT * FROM prr_ai_change_requests WHERE id = ${id} LIMIT 1
        `;
        if (rows?.length) return mapDbRowToRequest(rows[0]);
      }
    } catch {
      // fall through
    }
  }
  return memRequests.get(id) || null;
}

/**
 * Updates review status of an AI change request.
 */
export async function updateAiChangeRequestStatus(id, { status, reviewedBy, adminNote = "" }) {
  const reviewedAt = new Date().toISOString();
  const existing = memRequests.get(id);
  if (existing) {
    memRequests.set(id, { ...existing, status, reviewedBy, reviewedAt, adminNote });
  }

  if (isNeonConfigured()) {
    try {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        await sql`
          UPDATE prr_ai_change_requests
          SET status = ${status},
              reviewed_at = ${reviewedAt},
              reviewed_by = ${reviewedBy || "admin_prr"},
              admin_note = ${adminNote || ""}
          WHERE id = ${id}
        `;
      }
    } catch (err) {
      console.warn("[AI ChangeRequest] DB update warning:", err?.message || err);
    }
  }

  return memRequests.get(id) || { id, status, reviewedBy, reviewedAt, adminNote };
}
