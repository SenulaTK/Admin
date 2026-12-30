import { NextResponse } from "next/server";
import { sendResortEmail } from "../lib/emailService";
import { getUnifiedStore } from "../lib/bookingStore";
import { verifyFullAdminPasscode, extractAdminCredential } from "../lib/adminAuth";
import { apiError, ErrorCodes } from "../lib/apiResponse";
import { formatNearbyPlacesHtml } from "../../data/nearbyPlaces";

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
      messageSubject,
      messageText,
      templateType = "stay_activities_guide",
      category = "activities",
    } = body;
    const passcode = extractAdminCredential(request, body);

    // Verify admin privileges
    if (!verifyFullAdminPasscode(passcode)) {
      return apiError(ErrorCodes.UNAUTHORIZED, "Unauthorized. Admin privileges required.", 401);
    }

    if (!messageText || typeof messageText !== "string" || messageText.trim().length === 0) {
      return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "Message text is required.", 400);
    }

    const cleanSubject = (messageSubject || "").trim() || "🌿 Important Information & Activities for Your Stay - Your Property";
    const cleanGuestName = (guestName || "").trim() || "Valued Guest";
    const refCode = bookingId ? ` [${bookingId}]` : "";
    const fullSubject = cleanSubject.includes("Your Property")
      ? cleanSubject
      : `${cleanSubject}${refCode} - Your Property`;

    // 1. If bookingId is provided, optionally fetch booking context
    let bookingRecord = null;
    if (bookingId) {
      try {
        const store = await getUnifiedStore();
        bookingRecord = (store.bookings || []).find((b) => b.id === bookingId) || null;
      } catch (storeErr) {
        console.warn("Could not look up booking for guide dispatch:", storeErr);
      }
    }

    // 2. Dispatch Email if email provided
    let emailSent = false;
    let emailError = null;

    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const formattedMessageHtml = messageText
        .split("\n\n")
        .map((para) => `<p style="margin: 0 0 16px 0; line-height: 1.65; color: #e5e7eb; font-size: 15px;">${escapeHtml(para).replace(/\n/g, "<br/>")}</p>`)
        .join("");

      const isReviewRequest = templateType === "google_review_request";
      const headerBadgeText = isReviewRequest
        ? "Guest Feedback &amp; Review"
        : templateType === "pending_inquiry_note"
        ? "Booking Inquiry &amp; Provisional Hold"
        : "Guest Concierge &amp; Activities";
      const googleReviewCtaUrl = "https://example.com/reviews";

      const htmlEmail = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; max-width: 620px; margin: 0 auto; background: #071710; color: #ffffff; border-radius: 18px; overflow: hidden; border: 1px solid rgba(226, 185, 112, 0.4); box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
          <!-- Header Banner -->
          <div style="background: linear-gradient(135deg, #0e2e1e 0%, #06140d 100%); padding: 34px 26px; text-align: center; border-bottom: 2px solid #e2b970;">
            <div style="display: inline-block; background: rgba(226, 185, 112, 0.15); border: 1px solid rgba(226, 185, 112, 0.4); border-radius: 999px; padding: 4px 14px; margin-bottom: 12px;">
              <span style="color: #e2b970; font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase;">${headerBadgeText}</span>
            </div>
            <h1 style="color: #e2b970; margin: 0 0 6px 0; font-size: 24px; font-weight: 700; letter-spacing: 0.5px;">Your Property</h1>
            <p style="color: #a7f3d0; margin: 0; font-size: 13px; font-weight: 500; letter-spacing: 0.4px;">123 Example Road, Your City</p>
          </div>
          
          <!-- Content Body -->
          <div style="padding: 28px 24px;">
            <div style="background: rgba(255, 255, 255, 0.04); border-radius: 14px; padding: 22px; margin-bottom: 24px; border: 1px solid rgba(226, 185, 112, 0.25);">
              ${formattedMessageHtml}
            </div>

            ${isReviewRequest ? `
            <!-- Google Maps Review CTA -->
            <div style="text-align: center; margin: 26px 0;">
              <a href="${googleReviewCtaUrl}" style="background: linear-gradient(135deg, #e2b970 0%, #c59a4a 100%); color: #071710; padding: 14px 28px; border-radius: 10px; text-decoration: none; font-weight: 800; font-size: 15px; display: inline-block; box-shadow: 0 6px 18px rgba(226, 185, 112, 0.35);">
                ⭐ Leave a Review on Google Maps
              </a>
              <div style="margin-top: 12px;">
                <a href="https://example.com" style="color: #e2b970; font-size: 13px; text-decoration: underline; font-weight: 600;">
                  Visit Official Website &rarr;
                </a>
              </div>
            </div>
            ` : `
            <!-- Activity Highlights Cards -->
            <div style="margin-bottom: 24px;">
              <div style="font-size: 12px; font-weight: 800; color: #e2b970; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 1px;">
                ✨ Complimentary Resort Highlights &amp; Activities
              </div>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="font-size: 13px; color: #d1d5db; line-height: 1.5;">
                <tr>
                  <td style="padding: 8px 10px; background: rgba(226, 185, 112, 0.08); border-radius: 8px; margin-bottom: 6px; display: block; border: 1px solid rgba(226, 185, 112, 0.15);">
                    🏊 <strong>6 Natural River Swimming Pools:</strong> Crystal-clear mountain river baths and safe rock pools right in front of your cabana.
                  </td>
                </tr>
                <tr>
                  <td style="padding: 8px 10px; background: rgba(226, 185, 112, 0.08); border-radius: 8px; margin-bottom: 6px; display: block; border: 1px solid rgba(226, 185, 112, 0.15);">
                    🥾 <strong>Tea Plantation Walk to Sri Pada Viewpoint:</strong> Guided walks through our own tea plantation to a scenic viewpoint overlooking Sri Pada (Adam&apos;s Peak).
                  </td>
                </tr>
                <tr>
                  <td style="padding: 8px 10px; background: rgba(226, 185, 112, 0.08); border-radius: 8px; margin-bottom: 6px; display: block; border: 1px solid rgba(226, 185, 112, 0.15);">
                    🔥 <strong>Riverside BBQ &amp; Fresh Dining:</strong> Freshly prepared BBQ evenings under the stars with soothing water sounds.
                  </td>
                </tr>
                <tr>
                  <td style="padding: 10px 12px; background: rgba(226, 185, 112, 0.08); border-radius: 8px; display: block; border: 1px solid rgba(226, 185, 112, 0.15);">
                    🗺️ <strong>Places to Visit Nearby:</strong>
                    <ul style="margin: 8px 0 0 18px; padding: 0; line-height: 1.65;">
                      ${formatNearbyPlacesHtml()}
                    </ul>
                  </td>
                </tr>
              </table>
            </div>

            <!-- Action Buttons for Guest -->
            <div style="text-align: center; margin: 26px 0;">
              <a href="https://wa.me/15550100000" style="background: rgba(37, 211, 102, 0.18); border: 1.5px solid #25D366; color: #4ade80; padding: 12px 24px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 14px; display: inline-block;">
                📱 Message Front Desk on WhatsApp (+1 555 010 0000)
              </a>
              <div style="margin-top: 10px;">
                <a href="https://example.com" style="color: #e2b970; font-size: 13px; text-decoration: underline; font-weight: 600;">
                  Visit Official Website &amp; Gallery &rarr;
                </a>
              </div>
            </div>
            `}

            <!-- Footer Details -->
            <div style="border-top: 1px solid rgba(255, 255, 255, 0.12); padding-top: 20px; font-size: 12px; color: #9ca3af; line-height: 1.6;">
              <strong style="color: #fff;">Your Property</strong><br/>
              📍 <strong>Location:</strong> 123 Example Road, Your City<br/>
              📞 <strong>Hotline:</strong> +1 555 010 0000<br/>
              ✉️ <strong>Email:</strong> <a href="mailto:admin@example.com" style="color: #e2b970; text-decoration: none;">admin@example.com</a>
            </div>
          </div>
        </div>
      `;

      const emailResult = await sendResortEmail({
        to: email,
        subject: fullSubject,
        html: htmlEmail,
        text: messageText,
        formSubmitPayload: {
          "Booking Reference": bookingId || "N/A",
          "Guest Name": cleanGuestName,
          "Template Type": templateType,
          "Message Subject": fullSubject,
          "Message Text": messageText,
        },
        timeoutMs: 8000,
      });

      emailSent = emailResult.sent;
      emailError = emailResult.error;

      // Log email dispatch into Neon Postgres prr_email_logs
      try {
        const { getDb, isNeonConfigured, initNeonSchema } = await import("../lib/neonClient");
        if (isNeonConfigured()) {
          await initNeonSchema();
          const sql = getDb();
          if (sql) {
            const emailLogId = `egld_${bookingId || "gen"}_${Date.now()}`;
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
                ${bookingId || null},
                ${email},
                ${cleanGuestName},
                ${fullSubject},
                ${templateType || "stay_activities_guide"},
                ${emailSent ? "sent" : "queued"},
                0,
                'guide_sent',
                ${messageText},
                ${emailError || null},
                ${JSON.stringify({ phone, emailSent, category, timestamp: new Date().toISOString() })}::jsonb
              );
            `;
          }
        }
      } catch (dbLogErr) {
        console.warn("Neon guide email log warning:", dbLogErr);
      }
    }

    return NextResponse.json({
      success: true,
      bookingId: bookingId || null,
      emailSent,
      emailRecipient: email || null,
      emailError,
      templateType,
    });
  } catch (err) {
    console.error("send-guest-guide error:", err);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to dispatch guest message.", 500);
  }
}
