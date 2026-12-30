import nodemailer from "nodemailer";

/**
 * Creates and returns a unified Nodemailer transporter based on environment configuration.
 * Supports Gmail service or custom SMTP host/port.
 */
export function getEmailTransporter(timeoutMs = 6000) {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, "");

  if (!user || !pass) {
    return null;
  }

  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT) || 465;
  const isGmail = host.toLowerCase().includes("gmail");

  const transportOptions = isGmail
    ? {
        service: "gmail",
        auth: { user, pass },
        connectionTimeout: timeoutMs,
        greetingTimeout: Math.max(3000, timeoutMs - 1000),
      }
    : {
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
        connectionTimeout: timeoutMs,
        greetingTimeout: Math.max(3000, timeoutMs - 1000),
      };

  return {
    transporter: nodemailer.createTransport(transportOptions),
    fromAddress: `"Your Property" <${user}>`,
    user,
  };
}

/**
 * Sends an email using SMTP with fallback to FormSubmit if SMTP is unconfigured or fails.
 */
export async function sendResortEmail({
  to,
  replyTo,
  subject,
  html,
  text,
  formSubmitPayload,
  timeoutMs = 6000,
}) {
  let sent = false;
  let method = null;
  let error = null;

  const mailSetup = getEmailTransporter(timeoutMs);

  // 1. Primary: SMTP via Nodemailer
  if (mailSetup) {
    try {
      await mailSetup.transporter.sendMail({
        from: mailSetup.fromAddress,
        to,
        replyTo: replyTo || mailSetup.user,
        subject,
        html,
        text: text || "",
      });
      sent = true;
      method = "smtp";
    } catch (err) {
      console.warn("[Email Service] SMTP dispatch failed:", err?.message || err);
      error = err?.message || "SMTP error";
    }
  }

  // 2. Secondary Fallback: FormSubmit
  const STRICT_EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
  if (!sent && to && STRICT_EMAIL_RE.test(String(to).trim()) && formSubmitPayload) {
    try {
      const safeTo = encodeURIComponent(String(to).trim());
      const fsResponse = await fetch(`https://formsubmit.co/ajax/${safeTo}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          _subject: subject,
          _captcha: "false",
          ...formSubmitPayload,
        }),
        signal: AbortSignal.timeout(3500),
      });

      const fsData = await fsResponse.json().catch(() => null);
      if (fsResponse.ok && (fsData?.success === "true" || fsData?.success === true)) {
        sent = true;
        method = "formsubmit";
        error = null;
      }
    } catch (fsErr) {
      console.warn("[Email Service] FormSubmit fallback failed:", fsErr?.message || fsErr);
      if (!error) error = fsErr?.message || "FormSubmit fallback error";
    }
  }

  return { sent, method, error };
}
