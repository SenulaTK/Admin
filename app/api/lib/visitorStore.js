import crypto from "crypto";
import { hashVisitorPassword, verifyVisitorPassword } from "./adminAuth";
import { readVercelGlobalConfigItem, writeVercelGlobalConfigItem } from "./bookingStore";
import { getDb, isNeonConfigured, initNeonSchema } from "./neonClient";

let fallbackVisitorsMemory = [];

async function getFallbackVisitors() {
  const remote = await readVercelGlobalConfigItem("visitorAccounts");
  if (Array.isArray(remote) && (remote.length > 0 || fallbackVisitorsMemory.length === 0)) {
    fallbackVisitorsMemory = remote;
    return remote;
  }
  return fallbackVisitorsMemory;
}

async function saveFallbackVisitors(list) {
  fallbackVisitorsMemory = list;
  await writeVercelGlobalConfigItem("visitorAccounts", list);
}

function formatVisitorRow(row) {
  const expiresAtIso = row.expires_at ? new Date(row.expires_at).toISOString() : new Date().toISOString();
  const createdAtIso = row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString();
  const isRevoked = Boolean(row.is_revoked);
  const isExpired = new Date(expiresAtIso).getTime() <= Date.now();
  return {
    id: String(row.id),
    username: String(row.username),
    createdBy: String(row.created_by || "admin_prr"),
    expiresAt: expiresAtIso,
    createdAt: createdAtIso,
    isRevoked,
    isExpired,
  };
}

export async function listVisitorAccounts() {
  try {
    if (isNeonConfigured()) {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        const rows = await sql`
          SELECT id, username, created_by, expires_at, created_at, is_revoked
          FROM prr_visitor_accounts
          ORDER BY created_at DESC
          LIMIT 50;
        `;
        return (rows || []).map(formatVisitorRow);
      }
    }
  } catch (err) {
    console.warn("Neon listVisitorAccounts warning:", err);
  }
  const list = await getFallbackVisitors();
  return list.map(formatVisitorRow);
}

export async function createVisitorAccount({ username, password, expiresInMinutes = 1440, createdBy = "admin_prr" }) {
  const cleanUser = String(username || "").trim();
  const cleanPass = String(password || "").trim();

  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(cleanUser)) {
    throw new Error("Visitor username must be 3–40 characters (letters, numbers, ., _, -).");
  }
  const reserved = new Set(["admin", "admin_prr", "viewer_prr"]);
  if (reserved.has(cleanUser.toLowerCase())) {
    throw new Error("That username is reserved for permanent resort accounts.");
  }
  if (cleanPass.length < 4 || cleanPass.length > 100) {
    throw new Error("Visitor password must be between 4 and 100 characters.");
  }

  const mins = Math.max(5, Math.min(43200, Number(expiresInMinutes) || 1440));
  const now = Date.now();
  const expiresAtIso = new Date(now + mins * 60 * 1000).toISOString();
  const createdAtIso = new Date(now).toISOString();
  const id = `vis_${crypto.randomBytes(6).toString("hex")}`;
  const passwordHash = hashVisitorPassword(cleanPass);

  const record = {
    id,
    username: cleanUser,
    password_hash: passwordHash,
    created_by: createdBy,
    expires_at: expiresAtIso,
    created_at: createdAtIso,
    is_revoked: false,
  };

  if (isNeonConfigured()) {
    await initNeonSchema();
    const sql = getDb();
    if (sql) {
      await sql`
        INSERT INTO prr_visitor_accounts (id, username, password_hash, created_by, expires_at, created_at, is_revoked)
        VALUES (${id}, ${cleanUser}, ${passwordHash}, ${createdBy}, ${expiresAtIso}, ${createdAtIso}, false)
        ON CONFLICT (username) DO UPDATE SET
          id = EXCLUDED.id,
          password_hash = EXCLUDED.password_hash,
          created_by = EXCLUDED.created_by,
          expires_at = EXCLUDED.expires_at,
          created_at = EXCLUDED.created_at,
          is_revoked = false;
      `;
      return formatVisitorRow(record);
    }
  }

  const list = await getFallbackVisitors();
  const next = [record, ...list.filter((v) => String(v.username).toLowerCase() !== cleanUser.toLowerCase())];
  await saveFallbackVisitors(next);
  return formatVisitorRow(record);
}

export async function revokeVisitorAccount(id) {
  const cleanId = String(id || "").trim();
  if (!cleanId) return false;

  if (isNeonConfigured()) {
    await initNeonSchema();
    const sql = getDb();
    if (sql) {
      await sql`UPDATE prr_visitor_accounts SET is_revoked = true WHERE id = ${cleanId};`;
      return true;
    }
  }

  const list = await getFallbackVisitors();
  const next = list.map((v) => (v.id === cleanId ? { ...v, is_revoked: true } : v));
  await saveFallbackVisitors(next);
  return true;
}

export async function authenticateVisitorAccount(username, password) {
  const cleanUser = String(username || "").trim();
  const cleanPass = String(password || "").trim();
  if (!cleanUser || !cleanPass) return { matched: false };

  let row = null;
  try {
    if (isNeonConfigured()) {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        const rows = await sql`
          SELECT id, username, password_hash, expires_at, is_revoked
          FROM prr_visitor_accounts
          WHERE username = ${cleanUser}
          LIMIT 1;
        `;
        row = rows?.[0] || null;
      }
    } else {
      const list = await getFallbackVisitors();
      row = list.find((v) => v.username === cleanUser) || null;
    }
  } catch (err) {
    console.warn("authenticateVisitorAccount warning:", err);
    return { matched: false };
  }

  if (!row) return { matched: false };
  if (!verifyVisitorPassword(cleanPass, row.password_hash)) {
    return { matched: false };
  }

  const expiresAtMs = new Date(row.expires_at).getTime();
  if (row.is_revoked) {
    return { matched: true, expired: true, reason: "This temporary visitor account has been revoked." };
  }
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
    return { matched: true, expired: true, reason: "This temporary visitor account has expired." };
  }

  return {
    matched: true,
    expired: false,
    account: {
      username: row.username,
      role: "visitor",
      label: "Visitor (Censored)",
      expiresAtMs,
    },
  };
}
