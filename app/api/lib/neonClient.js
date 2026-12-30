import { neon } from "@neondatabase/serverless";

function getDatabaseUrl() {
  return (
    process.env.DATABASE_URL ||
    process.env.DATABASE_POSTGRES_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_POSTGRES_PRISMA_URL ||
    process.env.NEON_DATABASE_URL ||
    null
  );
}

/**
 * Checks whether the current process is running in test mode.
 */
export function isTestMode() {
  return process.env.NODE_ENV === "test" || process.env.TEST_MODE === "true";
}

/**
 * Checks if a given database URL points to a live/remote Neon cloud database
 * rather than a local or simulated test environment.
 */
export function isLiveNeonUrl(url) {
  if (!url || typeof url !== "string") return false;
  const lower = url.toLowerCase();
  if (
    lower.includes(".neon.tech") ||
    lower.includes("aws.neon.tech") ||
    lower.includes("pooler.neon.tech")
  ) {
    return true;
  }
  const isLocalOrMock =
    lower.includes("localhost") ||
    lower.includes("127.0.0.1") ||
    lower.includes("::1") ||
    lower.includes("0.0.0.0") ||
    lower.includes("mock_resort_test") ||
    lower.startsWith("mock://");
  return !isLocalOrMock;
}

/**
 * Standalone in-memory sandbox SQL runner for test environments where
 * global mockStore is not pre-registered.
 */
let standaloneSandboxState = null;
function getStandaloneSandboxDb() {
  if (!standaloneSandboxState) {
    standaloneSandboxState = {
      bookings: [],
      bookedDates: {},
      adminBlocks: {},
      settings: {},
      notifications: [],
      devices: [],
      visitors: [],
      pushSubscriptions: [],
      emailLogs: [],
    };
  }

  const sandboxSql = async function (strings, ...values) {
    const text = Array.isArray(strings)
      ? strings.reduce((acc, s, i) => acc + s + (i < values.length ? `$${i + 1}` : ""), "")
      : String(strings);

    // Schema DDL: safe no-op in sandbox
    if (/^\s*(CREATE|ALTER)\s+TABLE/i.test(text) || /^\s*CREATE\s+INDEX/i.test(text)) {
      return [];
    }

    // prr_bookings
    if (/FROM\s+prr_bookings/i.test(text) && /^\s*SELECT/i.test(text)) {
      if (/WHERE\s+id\s*=/i.test(text)) {
        const id = String(values[0]);
        const found = standaloneSandboxState.bookings.find((b) => b && String(b.id) === id);
        return found ? [{ ...found, raw_payload: found }] : [];
      }
      return standaloneSandboxState.bookings.map((b) => ({ ...b, raw_payload: b }));
    }

    // prr_booked_dates
    if (/FROM\s+prr_booked_dates/i.test(text) && /^\s*SELECT/i.test(text)) {
      const rows = [];
      for (const [d, set] of Object.entries(standaloneSandboxState.bookedDates)) {
        for (const roomId of set) {
          rows.push({ d, stay_date: d, room_id: roomId });
        }
      }
      return rows;
    }

    // prr_admin_blocks
    if (/FROM\s+prr_admin_blocks/i.test(text) && /^\s*SELECT/i.test(text)) {
      return Object.entries(standaloneSandboxState.adminBlocks).map(([d, b]) => ({
        d,
        stay_date: d,
        rooms: b.rooms || [],
        reason: b.reason || "",
        updated_at: b.updatedAt,
      }));
    }

    // prr_settings
    if (/FROM\s+prr_settings/i.test(text) && /^\s*SELECT/i.test(text)) {
      let key = values[0];
      if (!key) {
        const m = text.match(/key\s*=\s*'([^']+)'/i);
        if (m) key = m[1];
      }
      const val = standaloneSandboxState.settings[key];
      return val ? [{ key, value: val }] : [];
    }

    // prr_notifications
    if (/FROM\s+prr_notifications/i.test(text) && /^\s*SELECT/i.test(text)) {
      if (/is_confirmed\s*=\s*true/i.test(text) || /is_dismissed\s*=\s*true/i.test(text)) {
        return standaloneSandboxState.notifications.filter((n) => n.is_confirmed || n.is_dismissed);
      }
      return standaloneSandboxState.notifications.filter((n) => !n.is_dismissed);
    }

    // prr_authorized_devices
    if (/FROM\s+prr_authorized_devices/i.test(text) && /^\s*SELECT/i.test(text)) {
      if (/count\(\*\)/i.test(text)) {
        return [{ total: standaloneSandboxState.devices.length }];
      }
      return standaloneSandboxState.devices;
    }

    // Updates / Deletes / Inserts
    if (/^\s*INSERT\s+INTO\s+prr_settings/i.test(text)) {
      const key = values[0];
      let val = values[1];
      if (typeof val === "string") {
        try { val = JSON.parse(val); } catch {}
      }
      if (key) standaloneSandboxState.settings[key] = val;
      return [];
    }

    // prr_visitor_accounts
    if (/FROM\s+prr_visitor_accounts/i.test(text) && /^\s*SELECT/i.test(text)) {
      const list = standaloneSandboxState.visitors || [];
      if (/WHERE\s+username\s*=/i.test(text)) {
        const u = String(values[0] || "");
        return list.filter((v) => v.username === u);
      }
      return list;
    }

    if (/^\s*INSERT\s+INTO\s+prr_visitor_accounts/i.test(text)) {
      const [id, username, password_hash, created_by, expires_at, created_at] = values;
      const list = standaloneSandboxState.visitors || [];
      const row = {
        id,
        username,
        password_hash,
        created_by,
        expires_at,
        created_at,
        is_revoked: false,
      };
      standaloneSandboxState.visitors = [row, ...list.filter((v) => v.username !== username)];
      return [];
    }

    if (/^\s*UPDATE\s+prr_visitor_accounts/i.test(text)) {
      const id = String(values[0] || "");
      standaloneSandboxState.visitors = (standaloneSandboxState.visitors || []).map((v) =>
        v.id === id ? { ...v, is_revoked: true } : v
      );
      return [];
    }

    // prr_push_subscriptions
    if (/FROM\s+prr_push_subscriptions/i.test(text) && /^\s*SELECT/i.test(text)) {
      return standaloneSandboxState.pushSubscriptions || [];
    }

    if (/^\s*INSERT\s+INTO\s+prr_push_subscriptions/i.test(text)) {
      const [endpoint, device_id, username, role, subscription] = values;
      let subObj = subscription;
      if (typeof subObj === "string") {
        try { subObj = JSON.parse(subObj); } catch {}
      }
      const row = { endpoint, device_id, username, role, subscription: subObj, created_at: new Date().toISOString() };
      standaloneSandboxState.pushSubscriptions = [
        row,
        ...(standaloneSandboxState.pushSubscriptions || []).filter((s) => s.endpoint !== endpoint),
      ];
      return [];
    }

    if (/^\s*DELETE\s+FROM\s+prr_push_subscriptions/i.test(text)) {
      const target = String(values[0] || "");
      standaloneSandboxState.pushSubscriptions = (standaloneSandboxState.pushSubscriptions || []).filter(
        (s) => s.endpoint !== target && s.device_id !== target
      );
      return [];
    }

    return [];
  };

  sandboxSql.transaction = async function (callbackOrQueries) {
    if (typeof callbackOrQueries === "function") {
      const res = await callbackOrQueries(sandboxSql);
      return Array.isArray(res) ? Promise.all(res) : res;
    } else if (Array.isArray(callbackOrQueries)) {
      return Promise.all(callbackOrQueries);
    }
    return [];
  };

  return sandboxSql;
}

export function isNeonConfigured() {
  if (isTestMode()) {
    // In test mode, database operations are permitted via the safe in-memory sandbox
    return Boolean(getDatabaseUrl() || process.env.TEST_MODE === "true");
  }
  return Boolean(getDatabaseUrl());
}

/**
 * Returns a database client.
 * In production: connects to Neon PostgreSQL.
 * In test mode (NODE_ENV === "test" or TEST_MODE === "true"):
 * Guaranteed R3 runtime safety guard:
 * - Refuses to connect to any live Neon database (even if present in .env.local).
 * - Redirects queries to an isolated in-memory sandbox store.
 * - If R3_STRICT_THROW === "true", throws an explicit error when a live URL is detected.
 */
export function getDb() {
  const url = getDatabaseUrl();

  // Runtime Safety Guard (R3 Compliance)
  if (isTestMode()) {
    if (url && isLiveNeonUrl(url)) {
      const sanitizedHost = url.replace(/:\/\/.*@/, "://***@");
      console.warn(
        `[R3 SAFETY GUARD] Refusing live Neon connection during test execution: host=${sanitizedHost}. Redirecting to isolated in-memory sandbox store.`
      );
      if (process.env.R3_STRICT_THROW === "true") {
        throw new Error(
          `[R3 Compliance Error] Attempted to connect to live Neon database during test execution: host=${sanitizedHost}`
        );
      }
    }

    // Return the active mock store SQL client if registered in global test context
    if (globalThis.__MOCK_STORE__?.sql) {
      return globalThis.__MOCK_STORE__.sql;
    }

    // Fallback to standalone in-memory sandbox client
    return getStandaloneSandboxDb();
  }

  if (!url) return null;
  return neon(url);
}

// Automatically create tables if they do not exist
let schemaInitialized = false;

export async function initNeonSchema() {
  if (schemaInitialized) return true;
  const sql = getDb();
  if (!sql) return false;

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS prr_bookings (
        id VARCHAR(100) PRIMARY KEY,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        status VARCHAR(50) DEFAULT 'pending',
        source VARCHAR(50) DEFAULT 'website',
        guest_name VARCHAR(255) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        email VARCHAR(255),
        nic_passport VARCHAR(100),
        check_in DATE NOT NULL,
        check_out DATE NOT NULL,
        nights INT NOT NULL,
        total_pax INT NOT NULL,
        allocated_rooms JSONB NOT NULL DEFAULT '[]'::jsonb,
        rooms_config JSONB NOT NULL DEFAULT '[]'::jsonb,
        meal_plan VARCHAR(50),
        extra_option VARCHAR(50),
        special_requests TEXT,
        total_price NUMERIC(12, 2) DEFAULT 0,
        currency VARCHAR(10) DEFAULT 'LKR',
        raw_payload JSONB
      );
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS prr_booked_dates (
        stay_date DATE NOT NULL,
        room_id INT NOT NULL,
        booking_id VARCHAR(100),
        PRIMARY KEY (stay_date, room_id)
      );
    `;

    // Secondary indexes for high-concurrency atomic lookups and targeted deletions
    try {
      await sql`CREATE INDEX IF NOT EXISTS idx_prr_booked_dates_booking_id ON prr_booked_dates(booking_id);`;
      await sql`CREATE INDEX IF NOT EXISTS idx_prr_booked_dates_stay_date ON prr_booked_dates(stay_date);`;
    } catch {}

    await sql`
      CREATE TABLE IF NOT EXISTS prr_admin_blocks (
        stay_date DATE PRIMARY KEY,
        rooms JSONB NOT NULL DEFAULT '[]'::jsonb,
        reason TEXT,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS prr_settings (
        key VARCHAR(100) PRIMARY KEY,
        value JSONB NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS prr_notifications (
        id VARCHAR(100) PRIMARY KEY,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        title TEXT,
        message TEXT,
        priority VARCHAR(50) DEFAULT 'urgent',
        tags JSONB DEFAULT '[]'::jsonb,
        actions JSONB DEFAULT '[]'::jsonb,
        is_read BOOLEAN DEFAULT false,
        is_confirmed BOOLEAN DEFAULT false,
        is_dismissed BOOLEAN DEFAULT false,
        booking_id VARCHAR(100),
        raw_payload JSONB
      );
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS prr_email_logs (
        id VARCHAR(100) PRIMARY KEY,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        booking_id VARCHAR(100),
        recipient_email VARCHAR(255) NOT NULL,
        recipient_name VARCHAR(255),
        subject TEXT NOT NULL,
        template_type VARCHAR(50) DEFAULT 'confirmation_note',
        status VARCHAR(50) DEFAULT 'sent',
        amount_paid NUMERIC(12, 2) DEFAULT 0,
        payment_status VARCHAR(100),
        note_body TEXT,
        error_message TEXT,
        raw_payload JSONB
      );
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS prr_authorized_devices (
        device_id VARCHAR(120) PRIMARY KEY,
        device_name VARCHAR(255) NOT NULL,
        username VARCHAR(100) NOT NULL,
        role VARCHAR(50) DEFAULT 'full',
        registered_at TIMESTAMPTZ DEFAULT NOW(),
        last_seen TIMESTAMPTZ DEFAULT NOW(),
        is_active BOOLEAN DEFAULT true,
        is_primary BOOLEAN DEFAULT false,
        user_agent TEXT,
        ip_hint VARCHAR(100)
      );
    `;

    // Ensure is_primary column exists if table was already created
    try {
      await sql`ALTER TABLE prr_authorized_devices ADD COLUMN IF NOT EXISTS is_primary BOOLEAN DEFAULT false;`;
    } catch {}

    await sql`
      CREATE TABLE IF NOT EXISTS prr_visitor_accounts (
        id VARCHAR(120) PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_by VARCHAR(100) DEFAULT 'admin_prr',
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        is_revoked BOOLEAN DEFAULT false
      );
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS prr_push_subscriptions (
        endpoint TEXT PRIMARY KEY,
        device_id VARCHAR(120),
        username VARCHAR(100) DEFAULT 'admin_prr',
        role VARCHAR(50) DEFAULT 'full',
        subscription JSONB NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS prr_ai_change_requests (
        id VARCHAR(100) PRIMARY KEY,
        booking_id VARCHAR(100) NOT NULL,
        request_type VARCHAR(30) NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'pending_review',
        current_snapshot JSONB NOT NULL,
        requested_changes JSONB NOT NULL,
        price_delta NUMERIC(12, 2) DEFAULT 0,
        guest_reason TEXT,
        verification_method VARCHAR(40) NOT NULL,
        requester_ip_hint VARCHAR(100),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        reviewed_at TIMESTAMPTZ,
        reviewed_by VARCHAR(100),
        admin_note TEXT
      );
    `;

    try {
      await sql`CREATE INDEX IF NOT EXISTS idx_prr_ai_req_booking ON prr_ai_change_requests(booking_id);`;
      await sql`CREATE INDEX IF NOT EXISTS idx_prr_ai_req_status ON prr_ai_change_requests(status);`;
    } catch {}

    await sql`
      CREATE TABLE IF NOT EXISTS prr_ai_verification_attempts (
        key VARCHAR(160) PRIMARY KEY,
        failed_count INT NOT NULL DEFAULT 0,
        locked_until TIMESTAMPTZ,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `;

    schemaInitialized = true;
    return true;
  } catch (err) {
    console.error("Neon schema initialization error:", err);
    return false;
  }
}
