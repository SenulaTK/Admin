import { NextResponse } from "next/server";

function escapeIcsText(val) {
  return String(val || "")
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function sanitizeDateParam(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  return /^\d{8}$/.test(digits) ? digits : "";
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const title = searchParams.get("title") || "Your Property Reservation";
  const start = sanitizeDateParam(searchParams.get("start"));
  const end = sanitizeDateParam(searchParams.get("end")) || start;
  const location =
    searchParams.get("location") ||
    "Your Property, 123 Example Road, Your City";
  const details = searchParams.get("details") || "";
  const ref = searchParams.get("ref") || `prr-${Date.now()}`;

  if (!start) {
    return NextResponse.json({ error: "Missing valid start date (YYYYMMDD)." }, { status: 400 });
  }

  const stamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const safeFilename = String(ref).replace(/[^a-zA-Z0-9_-]/g, "_") || "Property-Booking";

  const icsLines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Your Property//Admin PMS//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${safeFilename}@example.com`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(details)}`,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return new NextResponse(icsLines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeFilename}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
