// Deterministic random-letter censorship helper for Visitor accounts.
// Uses a 32-bit FNV-1a hash seeded from each booking's ID so the same booking
// displays consistent random-letter codes across Command Center, Tape Chart,
// Bookings, and Mini Reference Calendar without leaking real guest PII.

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // 24 clear uppercase letters

function fnv1a32(str) {
  let hash = 0x811c9dc5;
  const input = String(str || "prr");
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function generateRandomLetters(seedStr, length = 3) {
  let state = fnv1a32(seedStr);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    out += LETTERS[state % LETTERS.length];
  }
  return out;
}

export function censorBookingForVisitor(booking) {
  if (!booking || typeof booking !== "object") return booking;
  const seed = String(booking.id || booking.stay?.checkIn || booking.createdAt || "prr");

  const codeA = generateRandomLetters(`${seed}:n1`, 3);
  const codeB = generateRandomLetters(`${seed}:n2`, 3);
  const phoneLetters = generateRandomLetters(`${seed}:ph`, 4);
  const waLetters = generateRandomLetters(`${seed}:wa`, 4);
  const emailLetters = generateRandomLetters(`${seed}:em`, 3).toLowerCase();

  const censoredName = `Guest ${codeA}-${codeB}`;
  const censoredPhone = `+94 7X-XXX-${phoneLetters}`;
  const censoredWa = `+94 7X-XXX-${waLetters}`;
  const censoredEmail = `${emailLetters}***@masked.prr`;

  const origGuest = booking.guest && typeof booking.guest === "object" ? booking.guest : {};
  const censoredGuest = {
    ...origGuest,
    fullName: censoredName,
    ...(origGuest.phone !== undefined ? { phone: censoredPhone } : {}),
    ...(origGuest.whatsapp !== undefined ? { whatsapp: censoredWa } : {}),
    ...(origGuest.email !== undefined ? { email: censoredEmail } : {}),
    ...(origGuest.specialRequests ? { specialRequests: "[Redacted]" } : {}),
    ...(origGuest.notes ? { notes: "[Redacted]" } : {}),
    ...(origGuest.nic ? { nic: "[Redacted]" } : {}),
    ...(origGuest.passport ? { passport: "[Redacted]" } : {}),
  };

  return {
    ...booking,
    ...(booking.guestName !== undefined ? { guestName: censoredName } : {}),
    ...(booking.phone !== undefined ? { phone: censoredPhone } : {}),
    ...(booking.whatsapp !== undefined ? { whatsapp: censoredWa } : {}),
    ...(booking.email !== undefined ? { email: censoredEmail } : {}),
    ...(booking.notes ? { notes: "[Redacted]" } : {}),
    ...(booking.adminNote ? { adminNote: "[Redacted]" } : {}),
    guest: censoredGuest,
  };
}
