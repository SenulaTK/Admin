import { NextResponse } from "next/server";

/**
 * Standard Machine-Readable Error Codes conforming to PROJECT.md § Interface Contracts
 */
export const ErrorCodes = {
  // Auth & Permissions (401 / 403)
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  DEVICE_FINGERPRINT_MISSING: "DEVICE_FINGERPRINT_MISSING",
  DEVICE_DEACTIVATED: "DEVICE_DEACTIVATED",
  UNREGISTERED_DEVICE: "UNREGISTERED_DEVICE",
  PRIMARY_DEVICE_PROTECTED: "PRIMARY_DEVICE_PROTECTED",
  LAST_DEVICE_PROTECTED: "LAST_DEVICE_PROTECTED",

  // Booking & Date Validation (400)
  INVALID_DATES: "INVALID_DATES",
  INVALID_DATE_RANGE: "INVALID_DATE_RANGE",
  BOOKING_HORIZON_EXCEEDED: "BOOKING_HORIZON_EXCEEDED",
  MAX_STAY_EXCEEDED: "MAX_STAY_EXCEEDED",
  MISSING_GUEST_INFO: "MISSING_GUEST_INFO",
  INVALID_OCCUPANCY: "INVALID_OCCUPANCY",
  ZERO_PRICE_FRAUD: "ZERO_PRICE_FRAUD",
  INVALID_PAYLOAD: "INVALID_PAYLOAD",
  INVALID_ACTION: "INVALID_ACTION",
  MISSING_REQUIRED_FIELD: "MISSING_REQUIRED_FIELD",

  // Allocation & Availability Conflicts (409)
  ROOMS_UNAVAILABLE: "ROOMS_UNAVAILABLE",
  ALLOCATION_CONFLICT: "ALLOCATION_CONFLICT",

  // Persistence & Server Errors (500 / 503)
  INTERNAL_SERVER_ERROR: "INTERNAL_SERVER_ERROR",
  DATABASE_UNAVAILABLE: "DATABASE_UNAVAILABLE",
  PERSISTENCE_FAILED: "PERSISTENCE_FAILED",
  RATE_LIMITED: "RATE_LIMITED",
};

/**
 * Standardized API Error Response Creator
 *
 * Conforms to PROJECT.md § Interface Contracts while preserving backward
 * compatibility for existing tests and client UI rendering.
 */
export function apiError(code, message, status = 400, details = null, extra = {}) {
  const msg = typeof message === "string" ? message : (message?.message || "An unexpected error occurred.");
  const errCode = code || (typeof message === "object" ? message?.code : null) || ErrorCodes.INTERNAL_SERVER_ERROR;

  const errorObj = {
    code: errCode,
    message: msg,
    ...(details !== null && details !== undefined ? { details } : {}),
  };

  return NextResponse.json(
    {
      success: false,
      error: msg,
      code: errCode,
      message: msg,
      errorDetails: errorObj,
      ...(details !== null && details !== undefined ? { details } : {}),
      ...extra,
    },
    {
      status,
      headers: {
        "Content-Type": "application/json",
      },
    }
  );
}

/**
 * Standardized API Success Response Creator
 */
export function apiSuccess(data = {}, message = undefined, status = 200, headers = {}) {
  return NextResponse.json(
    {
      success: true,
      ...(message ? { message } : {}),
      ...(typeof data === "object" && data !== null ? data : { data }),
    },
    {
      status,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
    }
  );
}
