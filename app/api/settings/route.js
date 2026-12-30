import { NextResponse } from "next/server";
import { readVercelGlobalConfigItem, writeVercelGlobalConfigItem } from "../lib/bookingStore";
import { getDb, isNeonConfigured, initNeonSchema } from "../lib/neonClient";
import { verifyFullAdminPasscode, verifyAnyAdminPasscode, extractAdminCredential } from "../lib/adminAuth";
import { RESORT_DATA } from "../../data/resortData";
import { apiError, ErrorCodes } from "../lib/apiResponse";
import { VALID_HOLIDAY_THEME_IDS } from "../../utils/holidayThemes";
import { DEFAULT_PRICING_MATRIX, OCCUPANCY_KEYS, MEAL_PLANS, ROOM_TYPES, resolvePricingMatrix } from "../../utils/pricing";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const DEFAULT_SETTINGS = {
  pricing: {
    roomOnlyPerPerson: 4500,
    bbPerPerson: 5500,
    hbPerPerson: 7500,
    fbPerPerson: 9000,
    bbqAddonPerPerson: 2000,
    minRoomOnlyPrice: DEFAULT_PRICING_MATRIX.minRoomRO.Triple,
    cabanaBaseRates: {
      "1": DEFAULT_PRICING_MATRIX.minRoomRO.Triple,
      "2": DEFAULT_PRICING_MATRIX.minRoomRO.Triple,
      "3": DEFAULT_PRICING_MATRIX.minRoomRO.Triple,
      "4": DEFAULT_PRICING_MATRIX.minRoomRO.Triple,
      "5": DEFAULT_PRICING_MATRIX.minRoomRO.Quadruple,
      "6": DEFAULT_PRICING_MATRIX.minRoomRO.Family,
    },
    packages: DEFAULT_PRICING_MATRIX.packages,
    minRoomRO: DEFAULT_PRICING_MATRIX.minRoomRO,
    adultMealPerMeal: DEFAULT_PRICING_MATRIX.adultMealPerMeal,
    childRoSupplement: DEFAULT_PRICING_MATRIX.childRoSupplement,
    childMealPerMeal: DEFAULT_PRICING_MATRIX.childMealPerMeal,
    bbqAdultAddon: DEFAULT_PRICING_MATRIX.bbqAdultAddon,
    bbqChildAddon: DEFAULT_PRICING_MATRIX.bbqChildAddon,
    bbqAdultAddonHbFb: DEFAULT_PRICING_MATRIX.bbqAdultAddonHbFb,
    bbqChildAddonHbFb: DEFAULT_PRICING_MATRIX.bbqChildAddonHbFb,
  },
  contact: {
    whatsappNumber: RESORT_DATA.contact?.whatsappNumber || "15550100000",
    displayPhone: RESORT_DATA.contact?.displayPhone || "+1 555 010 0000",
    email: RESORT_DATA.contact?.email || "admin@example.com",
    address: RESORT_DATA.location?.address || "123 Example Road, Your City",
  },
  announcement: {
    enabled: false,
    text: "",
    type: "info",
  },
  holidayTheme: "christmas",
  notifications: {
    androidTopic: process.env.OWNER_ANDROID_TOPIC || "",
  },
  updatedAt: new Date().toISOString(),
};

function mergePricingSettings(basePricing = {}, incomingPricing = {}) {
  const combinedRaw = {
    ...DEFAULT_SETTINGS.pricing,
    ...(basePricing || {}),
    ...(incomingPricing || {}),
    cabanaBaseRates: {
      ...DEFAULT_SETTINGS.pricing.cabanaBaseRates,
      ...(basePricing?.cabanaBaseRates || {}),
      ...(incomingPricing?.cabanaBaseRates || {}),
    },
    minRoomRO: {
      ...DEFAULT_PRICING_MATRIX.minRoomRO,
      ...(basePricing?.minRoomRO || {}),
      ...(incomingPricing?.minRoomRO || {}),
    },
    packages: {},
  };

  for (const occ of OCCUPANCY_KEYS) {
    combinedRaw.packages[occ] = {
      ...DEFAULT_PRICING_MATRIX.packages[occ],
      ...(basePricing?.packages?.[occ] || {}),
      ...(incomingPricing?.packages?.[occ] || {}),
    };
  }

  const resolved = resolvePricingMatrix(combinedRaw);
  return {
    ...combinedRaw,
    ...resolved,
    minRoomOnlyPrice: resolved.minRoomRO.Triple,
    cabanaBaseRates: {
      "1": resolved.minRoomRO.Triple,
      "2": resolved.minRoomRO.Triple,
      "3": resolved.minRoomRO.Triple,
      "4": resolved.minRoomRO.Triple,
      "5": resolved.minRoomRO.Quadruple,
      "6": resolved.minRoomRO.Family,
    },
  };
}

export async function readStoredResortSettings() {
  if (isNeonConfigured()) {
    try {
      await initNeonSchema();
      const sql = getDb();
      if (sql) {
        const rows = await sql`SELECT value FROM prr_settings WHERE key = 'resortSettings' LIMIT 1`;
        if (rows?.[0]?.value && typeof rows[0].value === "object") {
          return rows[0].value;
        }
      }
    } catch (neonErr) {
      console.warn("Neon settings read warning:", neonErr?.message || neonErr);
    }
  }
  return await readVercelGlobalConfigItem("resortSettings");
}

// GET /api/settings - Read global website settings from Neon Postgres / Vercel Global Config
export async function GET(request) {
  try {
    const passcode = extractAdminCredential(request);
    const isAdmin = verifyAnyAdminPasscode(passcode);

    const remoteSettings = await readStoredResortSettings();
    const merged = {
      ...DEFAULT_SETTINGS,
      ...(remoteSettings || {}),
      pricing: mergePricingSettings(DEFAULT_SETTINGS.pricing, remoteSettings?.pricing || {}),
      contact: {
        ...DEFAULT_SETTINGS.contact,
        ...(remoteSettings?.contact || {}),
      },
      announcement: {
        ...DEFAULT_SETTINGS.announcement,
        ...(remoteSettings?.announcement || {}),
      },
      ...(isAdmin
        ? {
            notifications: {
              ...DEFAULT_SETTINGS.notifications,
              ...(remoteSettings?.notifications || {}),
            },
          }
        : {}),
    };
    if (!isAdmin) {
      delete merged.notifications;
    }

    return NextResponse.json(
      {
        success: true,
        settings: merged,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("Settings GET Error:", error);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to load settings.", 500);
  }
}

// POST /api/settings - Save settings to Neon Postgres & Vercel Global Config (Requires Full Admin auth)
export async function POST(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const { settings } = body;
    const passcode = extractAdminCredential(request, body);

    if (!verifyFullAdminPasscode(passcode)) {
      return apiError(
        ErrorCodes.UNAUTHORIZED,
        "Unauthorized: Invalid management passcode or View-Only account cannot modify settings.",
        401
      );
    }

    if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
      return apiError(ErrorCodes.INVALID_PAYLOAD, "Invalid settings payload.", 400);
    }

    if (settings.pricing && typeof settings.pricing === "object") {
      const numericKeys = [
        "roomOnlyPerPerson",
        "bbPerPerson",
        "hbPerPerson",
        "fbPerPerson",
        "bbqAddonPerPerson",
        "minRoomOnlyPrice",
        "adultMealPerMeal",
        "childRoSupplement",
        "childMealPerMeal",
        "bbqAdultAddon",
        "bbqChildAddon",
        "bbqAdultAddonHbFb",
        "bbqChildAddonHbFb",
      ];
      for (const k of numericKeys) {
        if (settings.pricing[k] !== undefined && (!Number.isFinite(Number(settings.pricing[k])) || Number(settings.pricing[k]) < 0)) {
          return apiError(ErrorCodes.INVALID_PAYLOAD, `Invalid pricing value for ${k}.`, 400);
        }
      }
      if (settings.pricing.cabanaBaseRates && typeof settings.pricing.cabanaBaseRates === "object") {
        for (const [roomId, rate] of Object.entries(settings.pricing.cabanaBaseRates)) {
          if (!Number.isFinite(Number(rate)) || Number(rate) < 0) {
            return apiError(ErrorCodes.INVALID_PAYLOAD, `Invalid base rate for cabana ${roomId}.`, 400);
          }
        }
      }
      if (settings.pricing.minRoomRO && typeof settings.pricing.minRoomRO === "object") {
        for (const tier of ROOM_TYPES) {
          const v = settings.pricing.minRoomRO[tier];
          if (v !== undefined && (!Number.isFinite(Number(v)) || Number(v) < 0)) {
            return apiError(ErrorCodes.INVALID_PAYLOAD, `Invalid minimum RO rate for ${tier}.`, 400);
          }
        }
      }
      if (settings.pricing.packages && typeof settings.pricing.packages === "object") {
        for (const occ of OCCUPANCY_KEYS) {
          const row = settings.pricing.packages[occ];
          if (!row || typeof row !== "object") continue;
          for (const plan of MEAL_PLANS) {
            const v = row[plan];
            if (v !== undefined && (!Number.isFinite(Number(v)) || Number(v) < 0)) {
              return apiError(ErrorCodes.INVALID_PAYLOAD, `Invalid rate for ${occ} adults (${plan}).`, 400);
            }
          }
        }
      }
    }

    if (settings.holidayTheme !== undefined && !VALID_HOLIDAY_THEME_IDS.has(settings.holidayTheme)) {
      return apiError(ErrorCodes.INVALID_PAYLOAD, `Invalid holidayTheme preset: ${settings.holidayTheme}`, 400);
    }

    const currentSettings = (await readStoredResortSettings()) || DEFAULT_SETTINGS;
    const updatedSettings = {
      ...DEFAULT_SETTINGS,
      ...currentSettings,
      ...settings,
      pricing: mergePricingSettings(currentSettings.pricing || {}, settings.pricing || {}),
      contact: {
        ...DEFAULT_SETTINGS.contact,
        ...(currentSettings.contact || {}),
        ...(settings.contact || {}),
      },
      announcement: {
        ...DEFAULT_SETTINGS.announcement,
        ...(currentSettings.announcement || {}),
        ...(settings.announcement || {}),
      },
      notifications: {
        ...DEFAULT_SETTINGS.notifications,
        ...(currentSettings.notifications || {}),
        ...(settings.notifications || {}),
      },
      updatedAt: new Date().toISOString(),
    };

    let savedToNeon = false;
    if (isNeonConfigured()) {
      try {
        await initNeonSchema();
        const sql = getDb();
        if (sql) {
          await sql`
            INSERT INTO prr_settings (key, value, updated_at)
            VALUES ('resortSettings', ${JSON.stringify(updatedSettings)}::jsonb, NOW())
            ON CONFLICT (key) DO UPDATE SET
              value = EXCLUDED.value,
              updated_at = NOW();
          `;
          savedToNeon = true;
        }
      } catch (neonErr) {
        console.warn("Neon settings write warning:", neonErr?.message || neonErr);
      }
    }

    const savedToEdge = await writeVercelGlobalConfigItem("resortSettings", updatedSettings);

    return NextResponse.json({
      success: true,
      savedToNeon,
      savedToEdgeConfig: savedToEdge,
      settings: updatedSettings,
      message: "Resort settings updated and synchronized.",
    });
  } catch (error) {
    console.error("Settings POST Error:", error);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to update settings.", 500);
  }
}
