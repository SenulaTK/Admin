import fs from "fs";
import path from "path";
import { getDb, isNeonConfigured, initNeonSchema } from "./neonClient";

const DATA_FILE_PATH = path.join(process.cwd(), ".data", "bookingsData.json");
const LEGACY_FILE_PATH = path.join(process.cwd(), ".data", "blockedDates.json");

// Vercel Global Config (Edge Config) endpoint helper
export function getVercelEdgeConfigUrl(itemKey = "bookingsData") {
  const edgeConfig = process.env.EDGE_CONFIG;
  if (!edgeConfig) return null;
  try {
    const url = new URL(edgeConfig);
    // e.g. https://edge-config.vercel.com/ecfg_xxx?token=yyy -> /item/<itemKey>
    const token = url.searchParams.get("token");
    const baseUrl = `${url.protocol}//${url.host}${url.pathname}`.replace(/\/$/, "");
    return `${baseUrl}/item/${encodeURIComponent(itemKey)}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
  } catch (e) {
    return null;
  }
}

/**
 * Generic helper to write an item to Vercel Global Config (Edge Config)
 * with retry, rate-limiting (HTTP 429) backoff, timeout handling, and zero unhandled rejections.
 */
export async function writeVercelGlobalConfigItem(key, value, { maxRetries = 2, timeoutMs = 4000 } = {}) {
  try {
    const vercelApiToken = process.env.VERCEL_API_TOKEN;
    const edgeConfigId = process.env.EDGE_CONFIG_ID;
    const vercelTeamId = process.env.VERCEL_TEAM_ID;

    if (!vercelApiToken || !edgeConfigId) return false;
    if (!key || typeof key !== "string") return false;

    let serializedBody;
    try {
      serializedBody = JSON.stringify({
        items: [
          {
            operation: "upsert",
            key,
            value,
          },
        ],
      });
    } catch (serializeErr) {
      console.warn(`Vercel Edge Config serialization error for key "${key}":`, serializeErr?.message || serializeErr);
      return false;
    }

    const teamParam = vercelTeamId ? `?teamId=${encodeURIComponent(vercelTeamId)}` : "";
    const endpoint = `https://api.vercel.com/v1/edge-config/${edgeConfigId}/items${teamParam}`;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const patchRes = await fetch(endpoint, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${vercelApiToken}`,
            "Content-Type": "application/json",
          },
          body: serializedBody,
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (patchRes.ok) {
          return true;
        }

        const status = patchRes.status;
        if ((status === 429 || status >= 502) && attempt < maxRetries) {
          let waitMs = 300 * Math.pow(2, attempt) + Math.floor(Math.random() * 100);
          const retryAfter = patchRes.headers.get("retry-after");
          if (retryAfter) {
            const parsedSec = parseFloat(retryAfter);
            if (!isNaN(parsedSec) && parsedSec > 0 && parsedSec <= 3) {
              waitMs = Math.round(parsedSec * 1000);
            }
          }
          console.warn(`Vercel Edge Config status ${status} on key "${key}", retry ${attempt + 1}/${maxRetries + 1} in ${waitMs}ms`);
          await new Promise((resolve) => setTimeout(resolve, waitMs));
          continue;
        }

        console.warn(`Vercel Edge Config write failed for key "${key}": HTTP ${status}`);
        return false;
      } catch (attemptErr) {
        if (attempt < maxRetries) {
          const waitMs = 250 * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, waitMs));
          continue;
        }
        return false;
      }
    }
    return false;
  } catch (fatalErr) {
    console.warn(`Vercel Edge Config unexpected error for key "${key}":`, fatalErr?.message || fatalErr);
    return false;
  }
}

// Generic helper to read an item from Vercel Global Config
export async function readVercelGlobalConfigItem(key) {
  const url = getVercelEdgeConfigUrl(key);
  if (!url) return null;
  try {
    const res = await fetch(url, { cache: "no-store", next: { revalidate: 0 } });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn(`Vercel Edge Config read warning for key "${key}":`, err?.message || err);
  }
  return null;
}

export const ALL_CABANA_IDS = [1, 2, 3, 4, 5, 6];

export const CABANA_METADATA = {
  1: { id: 1, name: "Room 1 (Double Cabana)", type: "Triple", minPax: 1, maxPax: 3 },
  2: { id: 2, name: "Room 2 (Double Cabana)", type: "Triple", minPax: 1, maxPax: 3 },
  3: { id: 3, name: "Room 3 (Double Cabana)", type: "Triple", minPax: 1, maxPax: 3 },
  4: { id: 4, name: "Room 4 (Double Cabana)", type: "Triple", minPax: 1, maxPax: 3 },
  5: { id: 5, name: "Room 5 (Quadruple Cabana)", type: "Quadruple", minPax: 3, maxPax: 4 },
  6: { id: 6, name: "Room 6 (Family Cabana)", type: "Family", minPax: 4, maxPax: 6 },
};

export const CABANA_IDS_BY_TYPE = {
  Triple: [1, 2, 3, 4],
  Quadruple: [5],
  Family: [6],
};

// No fake seed data: an empty store must stay empty rather than inventing fully-booked dates.
const DEFAULT_BOOKED_DATA = {};

// Attach non-enumerable read-health markers (never serialized to clients / JSON payloads).
function markStore(store, meta) {
  Object.defineProperty(store, "__meta", { value: meta, enumerable: false, configurable: true });
  return store;
}

// Normalize date -> room IDs map: { "YYYY-MM-DD": [1, 2, ...] }
export function normalizeBookedData(rawObj) {
  if (!rawObj || typeof rawObj !== "object") return {};
  const normalized = {};
  for (const [date, rooms] of Object.entries(rawObj)) {
    if (Array.isArray(rooms)) {
      const cleanRooms = Array.from(new Set(rooms.map(Number)))
        .filter((n) => n >= 1 && n <= 6)
        .sort((a, b) => a - b);
      if (cleanRooms.length > 0) {
        normalized[date] = cleanRooms;
      }
    }
  }
  return normalized;
}

// Helper to get stay dates array (each night from checkIn up to night before checkOut)
export function getStayDates(checkIn, checkOut) {
  if (!checkIn || !checkOut) return [];
  const dates = [];
  const [y1, m1, d1] = checkIn.split("-").map(Number);
  const [y2, m2, d2] = checkOut.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return [];

  let curr = new Date(y1, m1 - 1, d1, 12, 0, 0);
  const end = new Date(y2, m2 - 1, d2, 12, 0, 0);

  while (curr < end) {
    const y = curr.getFullYear();
    const m = String(curr.getMonth() + 1).padStart(2, "0");
    const d = String(curr.getDate()).padStart(2, "0");
    dates.push(`${y}-${m}-${d}`);
    curr.setDate(curr.getDate() + 1);
  }
  if (dates.length === 0 && checkIn === checkOut) {
    dates.push(checkIn);
  }
  return dates;
}

// Compute detailed availability summary for each date
export function buildDetailedAvailability(bookedData) {
  const normalized = normalizeBookedData(bookedData);
  const fullyBookedDates = [];
  const dateAvailabilityByType = {};

  for (const [date, bookedRooms] of Object.entries(normalized)) {
    const bookedSet = new Set(bookedRooms);
    if (bookedSet.size >= 6) {
      fullyBookedDates.push(date);
    }
    const freeTriples = CABANA_IDS_BY_TYPE.Triple.filter((id) => !bookedSet.has(id));
    const freeQuads = CABANA_IDS_BY_TYPE.Quadruple.filter((id) => !bookedSet.has(id));
    const freeFamilies = CABANA_IDS_BY_TYPE.Family.filter((id) => !bookedSet.has(id));

    dateAvailabilityByType[date] = {
      bookedRooms: Array.from(bookedSet).sort((a, b) => a - b),
      freeRooms: ALL_CABANA_IDS.filter((id) => !bookedSet.has(id)),
      totalBooked: bookedSet.size,
      totalFree: Math.max(0, 6 - bookedSet.size),
      byType: {
        Triple: { free: freeTriples.length, freeIds: freeTriples, total: 4 },
        Quadruple: { free: freeQuads.length, freeIds: freeQuads, total: 1 },
        Family: { free: freeFamilies.length, freeIds: freeFamilies, total: 1 },
      },
    };
  }

  fullyBookedDates.sort();
  return {
    bookedData: normalized,
    blockedDates: fullyBookedDates,
    dateAvailabilityByType,
    totalCabanas: 6,
  };
}

// Allocate specific Cabana IDs (1..6) for a requested roomsConfig across stayDates
export function allocateCabanasForStay(bookedData, stayDates, roomsConfig, requestedCount = 1, explicitRooms = null) {
  const normalized = normalizeBookedData(bookedData);

  // Determine which rooms are already occupied on ANY of the stayDates
  const occupiedAcrossStay = new Set();
  for (const d of stayDates) {
    (normalized[d] || []).forEach((r) => occupiedAcrossStay.add(Number(r)));
  }

  // If explicit room IDs are passed (e.g. from user picking specific rooms or Admin manual booking)
  if (Array.isArray(explicitRooms) && explicitRooms.length > 0) {
    const validExplicit = Array.from(new Set(explicitRooms.map(Number))).filter((r) => r >= 1 && r <= 6).sort((a, b) => a - b);
    const conflicts = validExplicit.filter((r) => occupiedAcrossStay.has(r));
    const cfgList = Array.isArray(roomsConfig) ? roomsConfig : [];
    const claimedCfg = new Set();
    const matchedCfg = new Array(validExplicit.length).fill(null);

    // Pass 1: exact cabanaId match
    validExplicit.forEach((id, idx) => {
      const cfgIdx = cfgList.findIndex((c, i) => !claimedCfg.has(i) && Number(c?.cabanaId) === id);
      if (cfgIdx !== -1) {
        matchedCfg[idx] = cfgList[cfgIdx];
        claimedCfg.add(cfgIdx);
      }
    });

    // Pass 2a: same room tier match
    validExplicit.forEach((id, idx) => {
      if (matchedCfg[idx]) return;
      const targetType = CABANA_METADATA[id]?.type || "Triple";
      const cfgIdx = cfgList.findIndex((c, i) => {
        if (claimedCfg.has(i)) return false;
        const rawType = String(c?.type || "");
        const cfgType = rawType.includes("Family") ? "Family" : rawType.includes("Quad") ? "Quadruple" : "Triple";
        return cfgType === targetType;
      });
      if (cfgIdx !== -1) {
        matchedCfg[idx] = cfgList[cfgIdx];
        claimedCfg.add(cfgIdx);
      }
    });

    // Pass 2b: fallback to remaining unclaimed configs in order
    validExplicit.forEach((_, idx) => {
      if (matchedCfg[idx]) return;
      const cfgIdx = cfgList.findIndex((__, i) => !claimedCfg.has(i));
      if (cfgIdx !== -1) {
        matchedCfg[idx] = cfgList[cfgIdx];
        claimedCfg.add(cfgIdx);
      }
    });

    const explicitAssignments = validExplicit.map((id, idx) => {
      const cfg = matchedCfg[idx] || {};
      const roomMeta = CABANA_METADATA[id] || {};
      return {
        cabanaId: id,
        cabanaName: roomMeta.name || `Cabana ${id}`,
        type: roomMeta.type || "Triple",
        adults: Number(cfg.adults) || (roomMeta.type === "Family" ? 4 : roomMeta.type === "Quadruple" ? 3 : 2),
        children6to11: Number(cfg.children6to11) || 0,
        childrenUnder5: Number(cfg.childrenUnder5) || 0,
      };
    });
    return {
      success: conflicts.length === 0,
      allocatedRooms: validExplicit,
      roomAssignments: explicitAssignments,
      conflicts,
      error: conflicts.length > 0
        ? `Room(s) ${conflicts.join(", ")} are already booked during the selected dates.`
        : null,
    };
  }

  const chosenRooms = new Set();
  const roomAssignments = [];

  if (Array.isArray(roomsConfig) && roomsConfig.length > 0) {
    for (let i = 0; i < roomsConfig.length; i++) {
      const cfg = roomsConfig[i];
      const rawType = cfg.type || "Triple";
      const typeKey = rawType.includes("Family")
        ? "Family"
        : rawType.includes("Quad")
        ? "Quadruple"
        : "Triple";

      const preferredPool = CABANA_IDS_BY_TYPE[typeKey] || CABANA_IDS_BY_TYPE.Triple;
      let assignedId = preferredPool.find(
        (id) => !occupiedAcrossStay.has(id) && !chosenRooms.has(id)
      );

      // If specific tier pool is full, check if another larger/available room can be used or report conflict
      if (!assignedId) {
        return {
          success: false,
          allocatedRooms: [],
          conflicts: preferredPool,
          failedType: typeKey,
          error: `No ${typeKey} Cabana is available for all nights of your stay (${stayDates[0]} to ${stayDates[stayDates.length - 1]}).`,
        };
      }

      chosenRooms.add(assignedId);
      roomAssignments.push({
        cabanaId: assignedId,
        cabanaName: CABANA_METADATA[assignedId]?.name || `Cabana ${assignedId}`,
        type: typeKey,
        adults: Number(cfg.adults) || 2,
        children6to11: Number(cfg.children6to11) || 0,
        childrenUnder5: Number(cfg.childrenUnder5) || 0,
      });
    }
  } else {
    // Fallback: allocate N available cabanas
    const count = Math.min(6, Math.max(1, Number(requestedCount) || 1));
    for (const id of ALL_CABANA_IDS) {
      if (!occupiedAcrossStay.has(id) && !chosenRooms.has(id)) {
        chosenRooms.add(id);
        roomAssignments.push({
          cabanaId: id,
          cabanaName: CABANA_METADATA[id]?.name || `Cabana ${id}`,
          type: CABANA_METADATA[id]?.type || "Triple",
          adults: 2,
          children6to11: 0,
          childrenUnder5: 0,
        });
        if (chosenRooms.size >= count) break;
      }
    }

    if (chosenRooms.size < count) {
      return {
        success: false,
        allocatedRooms: [],
        conflicts: Array.from(occupiedAcrossStay),
        error: `Only ${6 - occupiedAcrossStay.size} cabana(s) available across the selected dates.`,
      };
    }
  }

  return {
    success: true,
    allocatedRooms: Array.from(chosenRooms).sort((a, b) => a - b),
    roomAssignments,
    conflicts: [],
    error: null,
  };
}

// Short-TTL in-memory write-through cache for ultra-fast reads
let memoryStoreCache = null;
let memoryStoreCacheTime = 0;
const MEMORY_CACHE_TTL_MS = 2500;

// Read the full unified store from Memory Cache -> Remote Store -> Local JSON
export async function getUnifiedStore({ forceRefresh = false } = {}) {
  const neonEnabled = isNeonConfigured();
  const now = Date.now();
  // Only serve short-TTL in-memory cache when Neon is NOT configured (serverless Lambdas must not serve stale cross-instance state)
  if (!neonEnabled && !forceRefresh && memoryStoreCache && now - memoryStoreCacheTime < MEMORY_CACHE_TTL_MS) {
    return memoryStoreCache;
  }

  let storeData = null;
  let source = null;
  let degraded = false;

  // 1. Neon Postgres Database (Relational SQL Primary)
  if (neonEnabled) {
    try {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        const [bookingsRes, bookedDatesRes, blocksRes, metaRes, notifStateRes] = await Promise.allSettled([
          sql`SELECT * FROM prr_bookings`,
          sql`SELECT stay_date::text as d, room_id FROM prr_booked_dates`,
          sql`SELECT stay_date::text as d, rooms, reason, updated_at FROM prr_admin_blocks`,
          sql`SELECT value FROM prr_settings WHERE key = 'store_meta' LIMIT 1`,
          sql`SELECT id, booking_id, is_confirmed, is_dismissed FROM prr_notifications WHERE is_confirmed = true OR is_dismissed = true`,
        ]);

        if (bookingsRes.status === "rejected") {
          throw bookingsRes.reason;
        }
        if (bookedDatesRes.status === "rejected" || blocksRes.status === "rejected") {
          console.warn(
            "Neon auxiliary read warning:",
            bookedDatesRes.reason?.message || blocksRes.reason?.message
          );
          degraded = true;
        }

        const bookingsRows = bookingsRes.value || [];
        const bookedDatesRows = bookedDatesRes.status === "fulfilled" ? bookedDatesRes.value || [] : [];
        const blocksRows = blocksRes.status === "fulfilled" ? blocksRes.value || [] : [];
        const metaRows = metaRes.status === "fulfilled" ? metaRes.value : [];
        const notifStateRows = notifStateRes.status === "fulfilled" ? notifStateRes.value : [];

        const neonBookedRooms = {};
        for (const row of bookedDatesRows) {
          const dStr = row.d ? row.d.slice(0, 10) : "";
          if (dStr) {
            if (!neonBookedRooms[dStr]) neonBookedRooms[dStr] = [];
            neonBookedRooms[dStr].push(Number(row.room_id));
          }
        }

        const neonAdminBlocks = {};
        for (const row of blocksRows) {
          const dStr = row.d ? row.d.slice(0, 10) : "";
          if (dStr) {
            neonAdminBlocks[dStr] = {
              rooms: Array.isArray(row.rooms) ? row.rooms : [],
              reason: row.reason || "",
              updatedAt: row.updated_at,
            };
          }
        }

        const toIsoDateStr = (val) => {
          if (!val) return "";
          if (val instanceof Date) return val.toISOString().slice(0, 10);
          return String(val).slice(0, 10);
        };

        const neonBookings = bookingsRows
          .map((r) => {
            if (!r) return null;
            let payload = r.raw_payload;
            if (typeof payload === "string") {
              try {
                payload = JSON.parse(payload);
              } catch {
                payload = null;
              }
            }
            if (payload && typeof payload === "object" && payload.id) {
              return payload;
            }
            if (!r.id) return null;
            const checkIn = toIsoDateStr(r.check_in);
            const checkOut = toIsoDateStr(r.check_out);
            const stayDates = checkIn && checkOut ? getStayDates(checkIn, checkOut) : [];
            let allocatedRooms = r.allocated_rooms;
            if (typeof allocatedRooms === "string") {
              try { allocatedRooms = JSON.parse(allocatedRooms); } catch { allocatedRooms = []; }
            }
            let roomsConfig = r.rooms_config;
            if (typeof roomsConfig === "string") {
              try { roomsConfig = JSON.parse(roomsConfig); } catch { roomsConfig = []; }
            }
            return {
              id: r.id,
              createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
              updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString(),
              status: r.status || "pending",
              source: r.source || "website",
              guest: {
                fullName: r.guest_name || "Guest",
                phone: r.phone || "",
                email: r.email || "",
                nicOrPassport: r.nic_passport || "",
              },
              stay: {
                checkIn,
                checkOut,
                nights: Number(r.nights) || stayDates.length || 1,
                stayDates,
                totalPax: Number(r.total_pax) || 2,
              },
              allocatedRooms: Array.isArray(allocatedRooms) ? allocatedRooms : [],
              rooms: Array.isArray(roomsConfig) ? roomsConfig : [],
              package: {
                mealPlan: r.meal_plan || "BB",
                extraOption: r.extra_option || "None",
                specialRequests: r.special_requests || "",
              },
              pricing: {
                totalPrice: Number(r.total_price) || 0,
                currency: r.currency || "LKR",
              },
            };
          })
          .filter(Boolean)
          .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

        const storeMeta = metaRows?.[0]?.value || null;
        const neonDismissedSet = new Set(
          Array.isArray(storeMeta?.dismissedNotifications) ? storeMeta.dismissedNotifications : []
        );
        const neonConfirmedSet = new Set(
          Array.isArray(storeMeta?.confirmedNotifications) ? storeMeta.confirmedNotifications : []
        );

        for (const nrow of notifStateRows || []) {
          if (nrow.is_dismissed) {
            if (nrow.id) neonDismissedSet.add(nrow.id);
            if (nrow.booking_id) neonDismissedSet.add(nrow.booking_id);
          }
          if (nrow.is_confirmed) {
            if (nrow.id) neonConfirmedSet.add(nrow.id);
            if (nrow.booking_id) neonConfirmedSet.add(nrow.booking_id);
          }
        }

        const hasNeonBookingsOrBlocks =
          Object.keys(neonBookedRooms).length > 0 ||
          neonBookings.length > 0 ||
          Object.keys(neonAdminBlocks).length > 0;

        const hasNeonData =
          hasNeonBookingsOrBlocks ||
          Boolean(storeMeta?.initialized) ||
          neonDismissedSet.size > 0 ||
          neonConfirmedSet.size > 0;

        if (hasNeonData) {
          source = "neon";
          storeData = {
            bookedRooms: neonBookedRooms,
            bookings: neonBookings,
            adminBlocks: neonAdminBlocks,
            dismissedNotifications: Array.from(neonDismissedSet),
            confirmedNotifications: Array.from(neonConfirmedSet),
          };
        }

        // If Neon has 0 bookings/bookedRooms/adminBlocks (e.g. only store_meta or notification flags exist),
        // check Edge Config in case existing bookings/closed dates are still stored there.
        if (!hasNeonBookingsOrBlocks) {
          const edgeConfigUrl = getVercelEdgeConfigUrl();
          if (edgeConfigUrl) {
            try {
              const edgeRes = await fetch(edgeConfigUrl, {
                cache: "no-store",
                next: { revalidate: 0 },
              });
              if (edgeRes.ok) {
                const edgeJson = await edgeRes.json();
                const edgeHasBookingsOrBlocks =
                  edgeJson &&
                  typeof edgeJson === "object" &&
                  ((Array.isArray(edgeJson.bookings) && edgeJson.bookings.length > 0) ||
                    (edgeJson.bookedRooms && Object.keys(edgeJson.bookedRooms).length > 0) ||
                    (edgeJson.adminBlocks && Object.keys(edgeJson.adminBlocks).length > 0));
                if (edgeHasBookingsOrBlocks) {
                  const mergedDismissed = new Set([
                    ...(Array.isArray(edgeJson.dismissedNotifications) ? edgeJson.dismissedNotifications : []),
                    ...neonDismissedSet,
                  ]);
                  const mergedConfirmed = new Set([
                    ...(Array.isArray(edgeJson.confirmedNotifications) ? edgeJson.confirmedNotifications : []),
                    ...neonConfirmedSet,
                  ]);
                  source = "edge_recovery";
                  storeData = {
                    bookedRooms: edgeJson.bookedRooms || {},
                    bookings: Array.isArray(edgeJson.bookings) ? edgeJson.bookings : [],
                    adminBlocks: edgeJson.adminBlocks || {},
                    dismissedNotifications: Array.from(mergedDismissed),
                    confirmedNotifications: Array.from(mergedConfirmed),
                  };
                }
              }
            } catch (edgeErr) {
              console.warn("Vercel Edge Config recovery read warning:", edgeErr?.message || edgeErr);
            }
          }
        }
      }
    } catch (neonErr) {
      console.warn("Neon Postgres read warning:", neonErr?.message || neonErr);
      // Neon is the source of truth: a failed read means anything we fall back to may be stale/empty.
      degraded = true;
    }
  }

  // 2. Vercel Global Config (Edge Config) - Fallback when Neon is not configured or uninitialized (hasNeonData === false)
  if (!storeData) {
    const edgeConfigUrl = getVercelEdgeConfigUrl();
    if (edgeConfigUrl) {
      try {
        const edgeRes = await fetch(edgeConfigUrl, {
          cache: "no-store",
          next: { revalidate: 0 },
        });
        if (edgeRes.ok) {
          const edgeJson = await edgeRes.json();
          if (edgeJson && typeof edgeJson === "object" && (edgeJson.bookedRooms || edgeJson.bookings)) {
            storeData = edgeJson;
            source = "edge";
          }
        }
      } catch (edgeErr) {
        console.warn("Vercel Edge Config read warning:", edgeErr?.message || edgeErr);
      }
    }
  }

  // 3. Local file fallback to merge or seed if remote/cloud failed or Neon is uninitialized
  let localData = null;
  if (!storeData) {
    try {
      if (fs.existsSync(DATA_FILE_PATH)) {
        localData = JSON.parse(fs.readFileSync(DATA_FILE_PATH, "utf-8"));
      }
    } catch (err) {
      console.warn("Local store read warning:", err);
    }
  }

  const base = storeData || memoryStoreCache || localData || {};

  // Extract bookedRooms
  let bookedRooms = {};
  if (base.bookedRooms && typeof base.bookedRooms === "object") {
    bookedRooms = normalizeBookedData(base.bookedRooms);
  } else if (base.bookedDates && typeof base.bookedDates === "object") {
    bookedRooms = normalizeBookedData(base.bookedDates);
  } else if (Array.isArray(base.blockedDates)) {
    base.blockedDates.forEach((d) => {
      bookedRooms[d] = [...ALL_CABANA_IDS];
    });
  } else {
    bookedRooms = { ...DEFAULT_BOOKED_DATA };
  }

  const bookings = Array.isArray(base.bookings) ? base.bookings : [];
  const dismissedNotifications = Array.isArray(base.dismissedNotifications)
    ? Array.from(new Set(base.dismissedNotifications))
    : [];
  const confirmedNotifications = Array.isArray(base.confirmedNotifications)
    ? Array.from(new Set(base.confirmedNotifications))
    : [];
  const adminBlocks = base.adminBlocks && typeof base.adminBlocks === "object" ? base.adminBlocks : {};

  const assembled = {
    bookedRooms,
    bookings,
    dismissedNotifications,
    confirmedNotifications,
    adminBlocks,
  };

  if (!source) source = localData ? "local" : "empty";
  // Snapshot bookings at read time: route handlers mutate booking objects in place, so the
  // snapshot is the only reliable baseline for detecting which bookings actually changed.
  const bookingSnapshot = new Map(bookings.filter((b) => b && b.id).map((b) => [b.id, JSON.stringify(b)]));
  markStore(assembled, { source, degraded, bookingSnapshot });

  if (!degraded) {
    memoryStoreCache = assembled;
    memoryStoreCacheTime = Date.now();
  }
  return assembled;
}

// Save the full unified store to Remote Store + KV + Local JSON (single-trip when existingStore is provided)
export async function saveUnifiedStore(partialUpdate, existingStore = null) {
  const current = existingStore || (await getUnifiedStore({ forceRefresh: true }));
  const currentMeta = current.__meta || { source: "unknown", degraded: false };

  // Never persist on top of a degraded read (Neon configured but unreachable): the in-hand
  // data may be empty/stale and saving it would wipe or revert real bookings everywhere.
  if (isNeonConfigured() && currentMeta.degraded) {
    throw new Error("Store read was degraded (database unreachable); refusing to save to protect existing bookings.");
  }

  // Data recovered from Edge Config while Neon was empty must be migrated into Neon in full.
  const migrateAll = currentMeta.source === "edge_recovery";

  const nextBookedRooms = partialUpdate.bookedRooms !== undefined
    ? normalizeBookedData(partialUpdate.bookedRooms)
    : current.bookedRooms;

  const nextBookings = partialUpdate.bookings !== undefined
    ? partialUpdate.bookings
    : current.bookings;

  const nextDismissed = partialUpdate.dismissedNotifications !== undefined
    ? Array.from(new Set(partialUpdate.dismissedNotifications))
    : current.dismissedNotifications;

  const nextConfirmed = partialUpdate.confirmedNotifications !== undefined
    ? Array.from(new Set(partialUpdate.confirmedNotifications))
    : current.confirmedNotifications;

  const nextAdminBlocks = partialUpdate.adminBlocks !== undefined
    ? partialUpdate.adminBlocks
    : current.adminBlocks;

  const fullyBookedDates = Object.entries(nextBookedRooms)
    .filter(([_, rooms]) => rooms.length >= 6)
    .map(([date]) => date)
    .sort();

  const payloadData = {
    bookedRooms: nextBookedRooms,
    blockedDates: fullyBookedDates,
    bookings: nextBookings,
    dismissedNotifications: nextDismissed,
    confirmedNotifications: nextConfirmed,
    adminBlocks: nextAdminBlocks,
    updatedAt: new Date().toISOString(),
  };

  // Update write-through memory cache immediately
  memoryStoreCache = {
    bookedRooms: nextBookedRooms,
    bookings: nextBookings,
    dismissedNotifications: nextDismissed,
    confirmedNotifications: nextConfirmed,
    adminBlocks: nextAdminBlocks,
  };
  memoryStoreCacheTime = Date.now();

  // Run Neon Postgres, Vercel Global Config (Edge Config), Remote Cloud Store PUT, and KV updates in parallel
  const persistencePromises = [];

  // Neon Postgres persistence (executed atomically in a single transaction)
  if (isNeonConfigured()) {
    persistencePromises.push(
      (async () => {
        try {
          await initNeonSchema();
          const sql = getDb();
          if (!sql) return;

          const currentBookings = current.bookings || [];
          const currentById = currentMeta.bookingSnapshot || new Map(currentBookings.filter((b) => b && b.id).map((b) => [b.id, JSON.stringify(b)]));
          // Only upsert bookings that actually changed so concurrent requests don't revert each other.
          const changedBookings = migrateAll
            ? nextBookings
            : nextBookings.filter((b) => b && b.id && currentById.get(b.id) !== JSON.stringify(b));

          // Deletions are ONLY driven by explicit deletedBookingId(s). Diffing arrays is unsafe:
          // a stale/partial in-hand store would silently delete real bookings from the database.
          const removedBookingIds = [];
          if (partialUpdate.deletedBookingId && !removedBookingIds.includes(partialUpdate.deletedBookingId)) {
            removedBookingIds.push(partialUpdate.deletedBookingId);
          }
          if (Array.isArray(partialUpdate.deletedBookingIds)) {
            for (const dId of partialUpdate.deletedBookingIds) {
              if (dId && !removedBookingIds.includes(dId)) removedBookingIds.push(dId);
            }
          }

          const storeMetaPayload = {
            initialized: true,
            dismissedNotifications: nextDismissed,
            confirmedNotifications: nextConfirmed,
            updatedAt: payloadData.updatedAt,
          };

          await sql.transaction((txn) => {
            const queries = [];

            // 1. Targeted deletion of only specifically removed bookings
            if (removedBookingIds.length > 0) {
              queries.push(txn`DELETE FROM prr_bookings WHERE id = ANY(${removedBookingIds})`);
              if (partialUpdate.releaseDates !== false) {
                queries.push(txn`DELETE FROM prr_booked_dates WHERE booking_id = ANY(${removedBookingIds})`);
              } else {
                queries.push(txn`UPDATE prr_booked_dates SET booking_id = 'RETAINED_BLOCK' WHERE booking_id = ANY(${removedBookingIds})`);
              }
            }

            // 2. Upsert active structured bookings with full relational column sync
            if (partialUpdate.bookings !== undefined || migrateAll) {
              for (const b of changedBookings) {
                if (!b || !b.id) continue;
                queries.push(
                  txn`
                    INSERT INTO prr_bookings (
                      id, created_at, updated_at, status, source, guest_name, phone, email,
                      nic_passport, check_in, check_out, nights, total_pax, allocated_rooms,
                      rooms_config, meal_plan, extra_option, special_requests, total_price, currency, raw_payload
                    ) VALUES (
                      ${b.id},
                      ${b.createdAt ? new Date(b.createdAt) : new Date()},
                      ${b.updatedAt ? new Date(b.updatedAt) : new Date()},
                      ${b.status || "pending"},
                      ${b.source || "website"},
                      ${b.guest?.fullName || "Guest"},
                      ${b.guest?.phone || ""},
                      ${b.guest?.email || ""},
                      ${b.guest?.nicOrPassport || ""},
                      ${b.stay?.checkIn || "2026-01-01"},
                      ${b.stay?.checkOut || "2026-01-02"},
                      ${Number(b.stay?.nights) || 1},
                      ${Number(b.stay?.totalPax) || 2},
                      ${JSON.stringify(b.allocatedRooms || [])}::jsonb,
                      ${JSON.stringify(b.rooms || [])}::jsonb,
                      ${b.package?.mealPlan || "BB"},
                      ${b.package?.extraOption || "None"},
                      ${b.package?.specialRequests || ""},
                      ${Number(b.pricing?.totalPrice) || 0},
                      ${b.pricing?.currency || "LKR"},
                      ${JSON.stringify(b)}::jsonb
                    )
                    ON CONFLICT (id) DO UPDATE SET
                      status = EXCLUDED.status,
                      updated_at = NOW(),
                      source = EXCLUDED.source,
                      guest_name = EXCLUDED.guest_name,
                      phone = EXCLUDED.phone,
                      email = EXCLUDED.email,
                      nic_passport = EXCLUDED.nic_passport,
                      check_in = EXCLUDED.check_in,
                      check_out = EXCLUDED.check_out,
                      nights = EXCLUDED.nights,
                      total_pax = EXCLUDED.total_pax,
                      allocated_rooms = EXCLUDED.allocated_rooms,
                      rooms_config = EXCLUDED.rooms_config,
                      meal_plan = EXCLUDED.meal_plan,
                      extra_option = EXCLUDED.extra_option,
                      special_requests = EXCLUDED.special_requests,
                      total_price = EXCLUDED.total_price,
                      currency = EXCLUDED.currency,
                      raw_payload = EXCLUDED.raw_payload;
                  `
                );

                // Synchronize prr_booked_dates with populated booking_id
                if (b.status === "cancelled") {
                  queries.push(txn`DELETE FROM prr_booked_dates WHERE booking_id = ${b.id}`);
                } else {
                  const bDates = b.stay?.stayDates || getStayDates(b.stay?.checkIn, b.stay?.checkOut);
                  const bRooms = (Array.isArray(b.allocatedRooms) && b.allocatedRooms.length > 0)
                    ? b.allocatedRooms
                    : (Array.isArray(b.rooms) ? b.rooms.map((r) => r.cabanaId).filter(Boolean) : []);

                  // Release old dates for this booking (handles date shifts or room changes cleanly)
                  queries.push(txn`DELETE FROM prr_booked_dates WHERE booking_id = ${b.id}`);

                  for (const d of bDates) {
                    for (const r of bRooms) {
                      queries.push(
                        txn`
                          INSERT INTO prr_booked_dates (stay_date, room_id, booking_id)
                          VALUES (${d}, ${Number(r)}, ${b.id})
                          ON CONFLICT (stay_date, room_id) DO NOTHING;
                        `
                      );
                    }
                  }
                }
              }
            }

            // 3. Idempotently manage prr_admin_blocks and admin dates WITHOUT TRUNCATE
            if (partialUpdate.adminBlocks !== undefined || migrateAll) {
              const currentBlockDates = migrateAll ? [] : Object.keys(current.adminBlocks || {});
              const removedBlockDates = currentBlockDates.filter((d) => !nextAdminBlocks[d]);

              if (removedBlockDates.length > 0) {
                queries.push(txn`DELETE FROM prr_admin_blocks WHERE stay_date::text = ANY(${removedBlockDates})`);
                queries.push(
                  txn`DELETE FROM prr_booked_dates WHERE stay_date::text = ANY(${removedBlockDates}) AND booking_id = 'ADMIN_BLOCK'`
                );
              }

              for (const [dateStr, blockObj] of Object.entries(nextAdminBlocks)) {
                const blockRooms = (blockObj.rooms || []).map(Number).filter((r) => r >= 1 && r <= 6);
                queries.push(
                  txn`
                    INSERT INTO prr_admin_blocks (stay_date, rooms, reason, updated_at)
                    VALUES (
                      ${dateStr},
                      ${JSON.stringify(blockRooms)}::jsonb,
                      ${blockObj.reason || ""},
                      ${blockObj.updatedAt ? new Date(blockObj.updatedAt) : new Date()}
                    )
                    ON CONFLICT (stay_date) DO UPDATE SET
                      rooms = EXCLUDED.rooms,
                      reason = EXCLUDED.reason,
                      updated_at = EXCLUDED.updated_at;
                  `
                );

                // Synchronize prr_booked_dates for admin blocked rooms
                if (blockRooms.length > 0) {
                  queries.push(
                    txn`
                      DELETE FROM prr_booked_dates
                      WHERE stay_date = ${dateStr}
                        AND booking_id = 'ADMIN_BLOCK'
                        AND NOT (room_id = ANY(${blockRooms}))
                    `
                  );
                } else {
                  queries.push(
                    txn`
                      DELETE FROM prr_booked_dates
                      WHERE stay_date = ${dateStr}
                        AND booking_id = 'ADMIN_BLOCK'
                    `
                  );
                }

                for (const r of blockRooms) {
                  queries.push(
                    txn`
                      INSERT INTO prr_booked_dates (stay_date, room_id, booking_id)
                      VALUES (${dateStr}, ${Number(r)}, ${"ADMIN_BLOCK"})
                      ON CONFLICT (stay_date, room_id) DO UPDATE SET
                        booking_id = EXCLUDED.booking_id;
                    `
                  );
                }
              }
            }

            // 4. Fallback sync if only bookedRooms was supplied without bookings or adminBlocks
            if (
              partialUpdate.bookedRooms !== undefined &&
              partialUpdate.bookings === undefined &&
              partialUpdate.adminBlocks === undefined
            ) {
              for (const [dateStr, rIds] of Object.entries(nextBookedRooms)) {
                for (const rId of rIds) {
                  queries.push(
                    txn`
                      INSERT INTO prr_booked_dates (stay_date, room_id, booking_id)
                      VALUES (${dateStr}, ${Number(rId)}, 'SYSTEM_SYNC')
                      ON CONFLICT (stay_date, room_id) DO NOTHING;
                    `
                  );
                }
              }
            }

            // 5. Persist store metadata (confirmedNotifications, dismissedNotifications, initialized flag)
            queries.push(
              txn`
                INSERT INTO prr_settings (key, value, updated_at)
                VALUES ('store_meta', ${JSON.stringify(storeMetaPayload)}::jsonb, NOW())
                ON CONFLICT (key) DO UPDATE SET
                  value = EXCLUDED.value,
                  updated_at = NOW();
              `
            );

            // 6. Sync notification flags in prr_notifications
            // Only touch flags that changed relative to the in-hand store (no blanket resets).
            const nextConfirmedSet = new Set(nextConfirmed);
            const unconfirmed = (current.confirmedNotifications || []).filter((id) => !nextConfirmedSet.has(id));
            if (nextConfirmed.length > 0) {
              queries.push(
                txn`
                  UPDATE prr_notifications
                  SET is_confirmed = true
                  WHERE id = ANY(${nextConfirmed}) OR booking_id = ANY(${nextConfirmed})
                `
              );
            }
            if (unconfirmed.length > 0) {
              queries.push(
                txn`
                  UPDATE prr_notifications
                  SET is_confirmed = false
                  WHERE id = ANY(${unconfirmed}) OR booking_id = ANY(${unconfirmed})
                `
              );
            }

            if (nextDismissed.length > 0) {
              queries.push(
                txn`
                  UPDATE prr_notifications
                  SET is_dismissed = true
                  WHERE id = ANY(${nextDismissed}) OR booking_id = ANY(${nextDismissed})
                `
              );
            }

            return queries;
          });
        } catch (neonWriteErr) {
          console.warn("Neon Postgres write warning:", neonWriteErr?.message || neonWriteErr);
        }
      })()
    );
  }

  // Vercel Global Config (Edge Config) async sync via centralized resilient helper
  // Guard: never let a save shrink the Edge Config backup unless bookings were explicitly deleted.
  const explicitDeletes =
    (partialUpdate.deletedBookingId ? 1 : 0) +
    (Array.isArray(partialUpdate.deletedBookingIds) ? partialUpdate.deletedBookingIds.length : 0);
  const shrinksBookings = nextBookings.length + explicitDeletes < (current.bookings || []).length;
  if (shrinksBookings) {
    console.warn("Skipping Edge Config backup write: payload would drop bookings without explicit deletion.");
  } else {
    persistencePromises.push(
      writeVercelGlobalConfigItem("bookingsData", payloadData).catch((err) => {
        console.warn("Edge Config async sync failure in saveUnifiedStore:", err?.message || err);
        return false;
      })
    );
  }

  const kvUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const kvToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (kvUrl && kvToken && !shrinksBookings) {
    persistencePromises.push(
      (async () => {
        try {
          await fetch(`${kvUrl}/set/prr_room_bookings`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${kvToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(nextBookedRooms),
          });
        } catch (err) {
          console.warn("KV update warning:", err);
        }
      })()
    );
  }

  await Promise.allSettled(persistencePromises);

  // 3. Update Local JSON file
  try {
    const dir = path.dirname(DATA_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(
      DATA_FILE_PATH,
      JSON.stringify(
        {
          ...payloadData,
          bookedDates: nextBookedRooms,
        },
        null,
        2
      ),
      "utf-8"
    );
    fs.writeFileSync(LEGACY_FILE_PATH, JSON.stringify(fullyBookedDates, null, 2), "utf-8");
  } catch (err) {
    // Expected on read-only serverless file systems
  }

  return payloadData;
}
