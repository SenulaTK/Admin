import crypto from "crypto";

// Centralized Admin Credentials & Role Authorization
// Supports 2 separate accounts:
// 1. Full Admin (full access: block/unblock, confirm, cancel, manual walk-in, delete)
// 2. View Only (audit access: read matrix, bookings, notifications, print vouchers; modifying actions disabled)

const IS_PROD = process.env.NODE_ENV === "production" && process.env.TEST_MODE !== "true";

const DEFAULT_DEV_ADMIN_PASS = "Prr#94River!Admin2026$";
const DEFAULT_DEV_VIEW_PASS = "View#River%Guest2026!7x";
const DEFAULT_DEV_MASTER_PASS = "Master#Prr94!Owner2026$";

if (IS_PROD && (!process.env.ADMIN_FULL_PASSWORD || !process.env.ADMIN_SESSION_SECRET)) {
  console.warn(
    "[Security Notice] Configure ADMIN_FULL_PASSWORD, ADMIN_VIEW_PASSWORD, ADMIN_MASTER_PASSWORD, and ADMIN_SESSION_SECRET in production environment variables."
  );
}

export const ADMIN_ACCOUNTS = {
  // Account 1: Full Access Management
  admin: {
    username: "admin_prr",
    password:
      process.env.ADMIN_FULL_PASSWORD ||
      (process.env.ADMIN_STRICT_ENV === "true" && IS_PROD ? "" : DEFAULT_DEV_ADMIN_PASS),
    role: "full", // "full"
    label: "Full Management",
    description: "Full access to inventory, booking controls, and manual reservations",
  },
  // Account 2: View Only Auditor / Front Desk Staff
  viewer: {
    username: "viewer_prr",
    password:
      process.env.ADMIN_VIEW_PASSWORD ||
      (process.env.ADMIN_STRICT_ENV === "true" && IS_PROD ? "" : DEFAULT_DEV_VIEW_PASS),
    role: "viewer", // "viewer"
    label: "View Only",
    description: "Read-only access to calendar matrix, booking list, and printable vouchers",
  },
};

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (!a || !b) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    // Perform a dummy comparison to keep timing uniform
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function getSessionSecret() {
  if (process.env.ADMIN_SESSION_SECRET) {
    return process.env.ADMIN_SESSION_SECRET;
  }
  // Deterministically derive a distinct HMAC signing secret across serverless instances
  // using server-only environment entropy (never equal to the raw admin password)
  const envEntropy =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.VERCEL_API_TOKEN ||
    process.env.ADMIN_FULL_PASSWORD ||
    "prr_dev_session_secret_key";
  return crypto
    .createHmac("sha256", "prr_session_hmac_key_v1")
    .update(envEntropy)
    .digest("hex");
}

function normalizeRole(role) {
  if (role === "viewer") return "viewer";
  if (role === "visitor") return "visitor";
  return "full";
}

export function hashVisitorPassword(password) {
  const salt = crypto.randomBytes(12).toString("hex");
  const hash = crypto.scryptSync(String(password || ""), salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyVisitorPassword(password, storedHash) {
  if (!password || !storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actualHex = crypto.scryptSync(String(password), salt, 32).toString("hex");
  return safeEqual(actualHex, expectedHex);
}

export function createAdminSessionToken(username, role, deviceId = "", expiresAtMs = null) {
  const normalizedRole = normalizeRole(role);
  const defaultExp = Date.now() + 24 * 60 * 60 * 1000;
  const exp =
    typeof expiresAtMs === "number" && Number.isFinite(expiresAtMs) && expiresAtMs > 0
      ? Math.min(defaultExp, expiresAtMs)
      : defaultExp;
  const payload = {
    u: String(username || ""),
    r: normalizedRole,
    d: String(deviceId || ""),
    exp,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  return `prr_tok_${encoded}.${sig}`;
}

export function verifyAdminSessionToken(token) {
  if (typeof token !== "string" || !token.startsWith("prr_tok_")) return null;
  const raw = token.slice("prr_tok_".length);
  const dotIdx = raw.indexOf(".");
  if (dotIdx <= 0) return null;
  const encoded = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload || typeof payload.exp !== "number" || Date.now() > payload.exp) return null;
    return {
      username: payload.u,
      role: normalizeRole(payload.r),
      deviceId: payload.d || "",
    };
  } catch {
    return null;
  }
}

// Validate login credentials. Returns account object with role if valid, else null
export function authenticateAdminCredentials(username, password) {
  if (!username || !password) return null;
  const u = String(username).trim();
  const p = String(password).trim();

  for (const acc of Object.values(ADMIN_ACCOUNTS)) {
    if (acc.password && safeEqual(acc.username, u) && safeEqual(acc.password, p)) {
      return {
        username: acc.username,
        role: acc.role,
        label: acc.label,
      };
    }
  }

  // Backwards compatibility fallback only when ADMIN_PASSCODE is configured (or in non-prod)
  const legacyPasscode = process.env.ADMIN_PASSCODE || (IS_PROD ? "" : "resort2026");
  if (legacyPasscode && safeEqual(p, legacyPasscode) && (u === "admin" || u === "admin_prr" || u === "")) {
    return {
      username: ADMIN_ACCOUNTS.admin.username,
      role: "full",
      label: ADMIN_ACCOUNTS.admin.label,
    };
  }

  return null;
}

export const MASTER_PASSWORD =
  process.env.ADMIN_MASTER_PASSWORD ||
  (process.env.ADMIN_STRICT_ENV === "true" && IS_PROD ? "" : DEFAULT_DEV_MASTER_PASS);

export function verifyMasterPasscode(passcode) {
  if (!passcode) return false;
  const p = String(passcode).trim();
  return Boolean(MASTER_PASSWORD && safeEqual(p, MASTER_PASSWORD));
}

const revokedDeviceIds = new Set();

export function revokeAdminDevice(deviceId) {
  if (deviceId) revokedDeviceIds.add(String(deviceId));
}

export function allowAdminDevice(deviceId) {
  if (deviceId) revokedDeviceIds.delete(String(deviceId));
}

// Validate whether a provided authorization passcode or token permits modification actions (Full Admin)
export function verifyFullAdminPasscode(passcode) {
  if (!passcode) return false;
  const p = String(passcode).trim();

  const session = verifyAdminSessionToken(p);
  if (session) {
    if (session.deviceId && revokedDeviceIds.has(session.deviceId)) return false;
    return session.role === "full";
  }

  // Raw passwords only permitted outside strict production (e.g. test suites / local scripts)
  if (IS_PROD) return false;

  const legacyPasscode = process.env.ADMIN_PASSCODE || (IS_PROD ? "" : "resort2026");
  const fullMatch = ADMIN_ACCOUNTS.admin.password && safeEqual(p, ADMIN_ACCOUNTS.admin.password);
  const legacyMatch = legacyPasscode && safeEqual(p, legacyPasscode);
  return Boolean(fullMatch || legacyMatch);
}

// Read-level check: full admin or view-only password/token (used for reading bookings)
export function verifyAnyAdminPasscode(passcode) {
  if (!passcode) return false;
  const p = String(passcode).trim();

  const session = verifyAdminSessionToken(p);
  if (session) {
    if (session.deviceId && revokedDeviceIds.has(session.deviceId)) return false;
    return true;
  }

  if (IS_PROD) return false;

  if (verifyFullAdminPasscode(p)) return true;
  return Boolean(ADMIN_ACCOUNTS.viewer.password && safeEqual(p, ADMIN_ACCOUNTS.viewer.password));
}

// Notification polling check: accepts signed session tokens AND configured admin/viewer passwords
// even in production so the native Property Android APK background service (which stores the
// admin password in SharedPreferences and sends it in x-admin-passcode) never gets a 401.
export function verifyNotificationPollPasscode(passcode) {
  if (!passcode) return false;
  const p = String(passcode).trim();

  const session = verifyAdminSessionToken(p);
  if (session) {
    if (session.deviceId && revokedDeviceIds.has(session.deviceId)) return false;
    return true;
  }

  const fullMatch = ADMIN_ACCOUNTS.admin.password && safeEqual(p, ADMIN_ACCOUNTS.admin.password);
  const viewerMatch = ADMIN_ACCOUNTS.viewer.password && safeEqual(p, ADMIN_ACCOUNTS.viewer.password);
  const legacyPasscode = process.env.ADMIN_PASSCODE || (IS_PROD ? "" : "resort2026");
  const legacyMatch = legacyPasscode && safeEqual(p, legacyPasscode);
  return Boolean(fullMatch || viewerMatch || legacyMatch);
}

export function isFullAdminPollPasscode(passcode) {
  if (!passcode) return false;
  const p = String(passcode).trim();
  const session = verifyAdminSessionToken(p);
  if (session) {
    if (session.deviceId && revokedDeviceIds.has(session.deviceId)) return false;
    return session.role === "full";
  }
  const fullMatch = ADMIN_ACCOUNTS.admin.password && safeEqual(p, ADMIN_ACCOUNTS.admin.password);
  const legacyPasscode = process.env.ADMIN_PASSCODE || (IS_PROD ? "" : "resort2026");
  const legacyMatch = legacyPasscode && safeEqual(p, legacyPasscode);
  return Boolean(fullMatch || legacyMatch);
}

export const ADMIN_SESSION_COOKIE = "prr_admin_session";

export function getAdminCookieOptions(maxAgeSeconds = 24 * 60 * 60) {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: IS_PROD,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function extractAdminCredential(request, payload = null) {
  let cred = null;
  if (request && typeof request.headers?.get === "function") {
    const authHeader = request.headers.get("authorization") || "";
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      cred = authHeader.slice(7).trim();
    } else if (authHeader.trim()) {
      cred = authHeader.trim();
    }
    if (!cred) {
      cred = request.headers.get("x-admin-passcode") || null;
    }
    if (!cred && typeof request.cookies?.get === "function") {
      cred = request.cookies.get(ADMIN_SESSION_COOKIE)?.value || null;
    }
    if (!cred) {
      const cookieHeader = request.headers.get("cookie") || "";
      const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${ADMIN_SESSION_COOKIE}=([^;]+)`));
      if (match?.[1]) {
        try {
          cred = decodeURIComponent(match[1].trim());
        } catch {
          cred = match[1].trim();
        }
      }
    }
  }
  if (!cred && payload && typeof payload === "object") {
    cred = payload.passcode || null;
  }
  return cred;
}

// Lightweight in-memory rate limiter for auth & public booking endpoints (bypassed in test mode)
const rateLimitBuckets = new Map();
const MAX_RATE_LIMIT_BUCKETS = 1000;

export function checkRateLimit(key, maxAttempts = 20, windowMs = 60_000) {
  if (process.env.NODE_ENV === "test" || process.env.TEST_MODE === "true") {
    return { allowed: true };
  }
  const now = Date.now();
  if (rateLimitBuckets.size > MAX_RATE_LIMIT_BUCKETS) {
    for (const [k, v] of rateLimitBuckets.entries()) {
      if (now > v.resetAt) rateLimitBuckets.delete(k);
    }
  }
  const entry = rateLimitBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  if (entry.count >= maxAttempts) {
    return { allowed: false, retryAfterMs: entry.resetAt - now };
  }
  entry.count += 1;
  return { allowed: true };
}
