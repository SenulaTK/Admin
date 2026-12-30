import { NextResponse } from "next/server";
import { sendResortEmail } from "../lib/emailService";
import { getUnifiedStore, saveUnifiedStore, getStayDates, buildDetailedAvailability } from "../lib/bookingStore";
import { verifyFullAdminPasscode, extractAdminCredential } from "../lib/adminAuth";
import { apiError, ErrorCodes } from "../lib/apiResponse";

export const dynamic = "force-dynamic";

const escapeHtml = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export async function POST(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const {
      bookingId,
      guestName,
      phone,
      email,
      noteText,
      amountPaid,
      totalAmount,
      balanceDue,
      showAdvanceBalance = false,
      paymentStatus = "Full Payment Received",
      extraOption,
      allocatedRooms,
    } = body;
    const passcode = extractAdminCredential(request, body);

    // Verify admin privileges
    if (!verifyFullAdminPasscode(passcode)) {
      return apiError(ErrorCodes.UNAUTHORIZED, "Unauthorized. Admin privileges required.", 401);
    }

    if (!bookingId) {
      return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Booking ID is required.", 400);
    }

    // 1. Update Booking record in store (mark confirmed, lock cabanas & record payment)
    const store = await getUnifiedStore({ forceRefresh: true });
    const targetBooking = (store.bookings || []).find((b) => b.id === bookingId);
    const customRoomsRequested = Array.isArray(allocatedRooms) && allocatedRooms.length > 0
      ? allocatedRooms.map(Number).filter((r) => r >= 1 && r <= 6)
      : null;

    if (targetBooking && customRoomsRequested && customRoomsRequested.length > 0 && !body.force) {
      const prevRooms = (Array.isArray(targetBooking.allocatedRooms) && targetBooking.allocatedRooms.length > 0
        ? targetBooking.allocatedRooms
        : [1]).map(Number);
      const roomsChanged =
        customRoomsRequested.length !== prevRooms.length ||
        customRoomsRequested.some((r) => !prevRooms.includes(r));

      if (roomsChanged) {
        const stayDates = targetBooking.stay?.stayDates || getStayDates(targetBooking.stay?.checkIn, targetBooking.stay?.checkOut);
        const conflicts = [];
        for (const d of stayDates) {
          const occupiedByOther = new Set(store.adminBlocks?.[d]?.rooms || []);
          for (const other of store.bookings || []) {
            if (other.id !== bookingId && other.status !== "cancelled") {
              const otherDates = other.stay?.stayDates || getStayDates(other.stay?.checkIn, other.stay?.checkOut);
              if (otherDates.includes(d)) {
                (other.allocatedRooms || []).forEach((r) => occupiedByOther.add(Number(r)));
              }
            }
          }
          const conflicting = customRoomsRequested.filter((r) => occupiedByOther.has(r));
          if (conflicting.length > 0) {
            conflicts.push({ date: d, rooms: conflicting });
          }
        }
        if (conflicts.length > 0) {
          return apiError(
            ErrorCodes.ROOMS_UNAVAILABLE,
            `Cannot confirm booking ${bookingId}: Cabana(s) ${conflicts[0].rooms.join(", ")} already occupied on ${conflicts[0].date}.`,
            409,
            null,
            { conflicts }
          );
        }
      }
    }

    const confirmedSet = new Set(store.confirmedNotifications || []);
    confirmedSet.add(bookingId);
    const updatedBookedRooms = { ...(store.bookedRooms || {}) };

    let updated = false;
    const nowIso = new Date().toISOString();
    const finalAmount = Number(amountPaid) || 0;
    const finalTotalAmount = Number(totalAmount) || finalAmount;
    const finalBalanceDue = showAdvanceBalance
      ? Math.max(0, Number(balanceDue !== undefined ? balanceDue : finalTotalAmount - finalAmount))
      : 0;
    const updatedBookings = (store.bookings || []).map((b) => {
      if (b.id === bookingId) {
        updated = true;
        if (b.notifId) confirmedSet.add(b.notifId);
        const stayDates = b.stay?.stayDates || getStayDates(b.stay?.checkIn, b.stay?.checkOut);
        const prevRooms = Array.isArray(b.allocatedRooms) && b.allocatedRooms.length > 0 ? b.allocatedRooms : [1];
        const roomsToLock = customRoomsRequested && customRoomsRequested.length > 0 ? customRoomsRequested : prevRooms;

        // Release previous rooms first if rooms were reassigned
        for (const d of stayDates) {
          const existing = new Set(updatedBookedRooms[d] || []);
          prevRooms.forEach((r) => existing.delete(Number(r)));
          // Re-assert rooms held by other active bookings on date d
          (store.bookings || []).forEach((other) => {
            if (other.id !== bookingId && other.status !== "cancelled") {
              const otherDates = other.stay?.stayDates || getStayDates(other.stay?.checkIn, other.stay?.checkOut);
              if (otherDates.includes(d)) {
                (other.allocatedRooms || []).forEach((r) => existing.add(Number(r)));
              }
            }
          });
          (store.adminBlocks?.[d]?.rooms || []).forEach((r) => existing.add(Number(r)));
          roomsToLock.forEach((r) => existing.add(Number(r)));
          updatedBookedRooms[d] = Array.from(existing)
            .filter((r) => r >= 1 && r <= 6)
            .sort((a, b) => a - b);
        }

        const existingRoomsArray = Array.isArray(b.rooms) ? b.rooms : [];
        const existingRoomsMap = new Map(existingRoomsArray.map((rm) => [Number(rm.cabanaId), rm]));
        const updatedRoomDetails = roomsToLock.map((id, idx) => {
          const numId = Number(id);
          const byId = existingRoomsMap.get(numId);
          const byIndex = existingRoomsArray.length === roomsToLock.length ? existingRoomsArray[idx] : null;
          const baseRoom = byId || byIndex;
          const targetType = numId === 6 ? "Family" : numId === 5 ? "Quadruple" : "Triple";
          const defaultAdults = targetType === "Family" ? 4 : targetType === "Quadruple" ? 3 : 2;
          const displayTier = targetType === "Triple" ? "Double" : targetType;
          return {
            ...(baseRoom || {}),
            cabanaId: numId,
            cabanaName: `Cabana ${numId} (${displayTier} Cabana)`,
            type: targetType,
            adults: baseRoom?.adults || defaultAdults,
            children6to11: baseRoom?.children6to11 || 0,
            childrenUnder5: baseRoom?.childrenUnder5 || 0,
          };
        });

        return {
          ...b,
          status: "confirmed",
          updatedAt: nowIso,
          allocatedRooms: roomsToLock,
          rooms: updatedRoomDetails,
          guest: {
            ...b.guest,
            phone: phone || b.guest?.phone,
            email: email || b.guest?.email,
          },
          package: {
            ...b.package,
            extraOption: extraOption !== undefined ? extraOption : b.package?.extraOption,
          },
          pricing: {
            ...b.pricing,
            totalPrice: finalTotalAmount > 0 ? finalTotalAmount : b.pricing?.totalPrice,
            amountPaid: finalAmount > 0 ? finalAmount : Number(b.pricing?.totalPrice) || 0,
            balanceDue: finalBalanceDue,
          },
          payment: {
            status: paymentStatus,
            amount: finalAmount > 0 ? finalAmount : Number(b.pricing?.totalPrice) || 0,
            balanceDue: finalBalanceDue,
            showAdvanceBalance: Boolean(showAdvanceBalance),
            confirmedAt: nowIso,
          },
        };
      }
      return b;
    });

    const saved = await saveUnifiedStore(
      {
        bookings: updatedBookings,
        bookedRooms: updatedBookedRooms,
        confirmedNotifications: Array.from(confirmedSet),
      },
      store
    );

    // Sync confirmation status in Neon prr_notifications table if configured
    try {
      const { getDb, isNeonConfigured } = await import("../lib/neonClient");
      if (isNeonConfigured()) {
        const sql = getDb();
        if (sql) {
          await sql`
            UPDATE prr_notifications
            SET is_confirmed = true, is_read = true
            WHERE booking_id = ${bookingId} OR id = ${bookingId};
          `;
        }
      }
    } catch (notifSyncErr) {
      console.warn("Neon notification confirm sync warning:", notifSyncErr);
    }

    // 2. Dispatch Email if email provided
    let emailSent = false;
    let emailError = null;

    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const emailSubject = `🌿 Official Payment & Reservation Confirmation [${bookingId}] - Your Property`;
      const htmlEmail = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; max-width: 620px; margin: 0 auto; background: #071710; color: #ffffff; border-radius: 18px; overflow: hidden; border: 1px solid rgba(226, 185, 112, 0.4); box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
          <!-- Header Banner -->
          <div style="background: linear-gradient(135deg, #0e2e1e 0%, #06140d 100%); padding: 36px 28px; text-align: center; border-bottom: 2px solid #e2b970;">
            <div style="display: inline-block; background: rgba(226, 185, 112, 0.15); border: 1px solid rgba(226, 185, 112, 0.4); border-radius: 999px; padding: 4px 14px; margin-bottom: 12px;">
              <span style="color: #e2b970; font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase;">Official Resort Voucher</span>
            </div>
            <h1 style="color: #e2b970; margin: 0 0 8px 0; font-size: 26px; font-weight: 700; letter-spacing: 0.5px;">Your Property</h1>
            <p style="color: #4ade80; margin: 0; font-size: 14px; font-weight: 600; letter-spacing: 0.5px;">✓ Payment Verified &amp; Reservation Confirmed</p>
          </div>
          
          <!-- Content Body -->
          <div style="padding: 30px 26px;">
            <p style="font-size: 16px; line-height: 1.6; margin: 0 0 22px 0; color: #e5e7eb;">
              Dear <strong>${escapeHtml(guestName || "Valued Guest")}</strong>,<br/>
              Thank you for choosing Your Property. We are delighted to inform you that your payment has been verified and your cabana accommodation is locked and reserved for your stay!
            </p>

            <!-- Payment Badge Card -->
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #0c2b1a; border: 1.5px solid #22c55e; border-radius: 14px; margin-bottom: 24px;">
              <tr>
                <td style="padding: 16px 18px; vertical-align: middle;">
                  <div style="color: #4ade80; font-weight: 800; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; line-height: 1.3;">💳 Status: ${escapeHtml(paymentStatus)}</div>
                  ${
                    showAdvanceBalance
                      ? `<div style="color: #d1fae5; font-size: 13px; margin-top: 5px; line-height: 1.4;">Total: <strong style="color: #ffffff;">Rs. ${finalTotalAmount.toLocaleString()} LKR</strong> &bull; Advance Paid: <strong style="color: #4ade80;">Rs. ${finalAmount.toLocaleString()} LKR</strong> &bull; Balance Due: <strong style="color: #fde047;">Rs. ${finalBalanceDue.toLocaleString()} LKR</strong></div>`
                      : `<div style="color: #d1fae5; font-size: 13px; margin-top: 5px; line-height: 1.3;">Verified Amount: <strong style="color: #ffffff;">Rs. ${Number(amountPaid || 0).toLocaleString()} LKR</strong></div>`
                  }
                </td>
                <td align="right" style="padding: 16px 18px; vertical-align: middle; width: 120px;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="right" style="border-collapse: separate;">
                    <tr>
                      <td align="center" bgcolor="#22c55e" style="background-color: #22c55e; color: #000000; font-weight: 800; font-size: 11px; padding: 7px 16px; border-radius: 999px; text-transform: uppercase; letter-spacing: 0.5px; white-space: nowrap; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                        CONFIRMED
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <!-- Booking Summary Box -->
            <div style="background: rgba(255, 255, 255, 0.04); border-radius: 14px; padding: 22px; margin-bottom: 24px; border: 1px solid rgba(255, 255, 255, 0.1);">
              <div style="font-size: 13px; font-weight: 800; color: #e2b970; margin-bottom: 14px; text-transform: uppercase; letter-spacing: 1px;">
                📋 Official Reservation Breakdown
              </div>
              <pre style="font-family: inherit; font-size: 14px; line-height: 1.65; margin: 0; white-space: pre-wrap; color: #e5e7eb; background: rgba(0,0,0,0.3); padding: 16px; border-radius: 10px; border: 1px solid rgba(226, 185, 112, 0.2);">${escapeHtml(noteText)}</pre>
            </div>

            <!-- Action Buttons for Guest -->
            <div style="text-align: center; margin: 26px 0;">
              <a href="https://example.com" style="background: linear-gradient(135deg, #e2b970 0%, #c49646 100%); color: #000; padding: 12px 26px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 4px 15px rgba(226, 185, 112, 0.3);">
                View Resort Website
              </a>
              <span style="display: inline-block; width: 12px;"></span>
              <a href="https://wa.me/15550100000" style="background: rgba(37, 211, 102, 0.15); border: 1px solid #25D366; color: #4ade80; padding: 12px 24px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 14px; display: inline-block;">
                Contact Front Desk (WhatsApp)
              </a>
            </div>

            <!-- Footer Details -->
            <div style="border-top: 1px solid rgba(255, 255, 255, 0.12); padding-top: 22px; font-size: 13px; color: #9ca3af; line-height: 1.65;">
              <strong style="color: #fff;">Your Property</strong><br/>
              📍 <strong>Location:</strong> 123 Example Road, Your City<br/>
              📞 <strong>Hotline:</strong> +1 555 010 0000<br/>
              ✉️ <strong>Official Email:</strong> <a href="mailto:admin@example.com" style="color: #e2b970; text-decoration: none;">admin@example.com</a><br/>
              🌐 <strong>Official Website:</strong> <a href="https://example.com" style="color: #e2b970; text-decoration: none;">example.com</a>
            </div>
          </div>
        </div>
      `;


      // 2. Dispatch email using unified email service
      const emailResult = await sendResortEmail({
        to: email,
        subject: emailSubject,
        html: htmlEmail,
        text: noteText,
        formSubmitPayload: {
          "Booking Reference": bookingId,
          "Guest Name": guestName,
          "Payment Status": paymentStatus,
          "Amount Verified": `Rs. ${Number(amountPaid || 0).toLocaleString()} LKR`,
          "Confirmation Note": noteText,
        },
        timeoutMs: 8000,
      });

      emailSent = emailResult.sent;
      emailError = emailResult.error;

      // 3. Log email dispatch into Neon Postgres
      try {
        const { getDb, isNeonConfigured, initNeonSchema } = await import("../lib/neonClient");
        if (isNeonConfigured()) {
          await initNeonSchema();
          const sql = getDb();
          if (sql) {
            const emailLogId = `elog_${bookingId}_${Date.now()}`;
            await sql`
              INSERT INTO prr_email_logs (
                id,
                booking_id,
                recipient_email,
                recipient_name,
                subject,
                template_type,
                status,
                amount_paid,
                payment_status,
                note_body,
                error_message,
                raw_payload
              ) VALUES (
                ${emailLogId},
                ${bookingId},
                ${email},
                ${guestName || "Guest"},
                ${emailSubject},
                'confirmation_note',
                ${emailSent ? "sent" : "queued"},
                ${Number(amountPaid || 0)},
                ${paymentStatus},
                ${noteText},
                ${emailError || null},
                ${JSON.stringify({ phone, emailSent, timestamp: new Date().toISOString() })}::jsonb
              );
            `;
          }
        }
      } catch (dbLogErr) {
        console.warn("Neon email log warning:", dbLogErr);
      }
    }

    const detailed = buildDetailedAvailability(saved.bookedRooms);

    return NextResponse.json({
      success: true,
      bookingId,
      updated,
      emailSent,
      emailRecipient: email || null,
      emailError,
      bookings: saved.bookings,
      bookedData: detailed.bookedData,
      blockedDates: detailed.blockedDates,
      confirmedNotifications: saved.confirmedNotifications,
    });
  } catch (err) {
    console.error("send-confirmation error:", err);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to dispatch confirmation note.", 500);
  }
}
