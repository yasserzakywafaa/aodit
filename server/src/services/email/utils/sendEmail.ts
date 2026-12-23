import CONFIG from "../../../config";
import type SMTPTransport from "nodemailer/lib/smtp-transport";
import type { Transporter } from "nodemailer";
import nodeMailer from "nodemailer";

/** Display name on every outbound email. */
export const EMAIL_SENDER_NAME = "aodit.ai";

export const isEmailConfigured = (): boolean =>
  Boolean(CONFIG.SMTP_HOST && CONFIG.SMTP_USER && CONFIG.SMTP_PASS);

/** `"aodit.ai" <info@swisslii.com>`: the sender is always the SMTP account. */
export const emailFrom = (): string => `"${EMAIL_SENDER_NAME}" <${CONFIG.SMTP_USER}>`;

/**
 * Google SMTP with an app password (Google account → Security → App passwords),
 * as in the SwissLII website.
 */
export function createSmtpTransporter(): Transporter<SMTPTransport.SentMessageInfo> {
  if (!isEmailConfigured()) {
    throw new Error("SMTP is not configured (SMTP_HOST, SMTP_USER, SMTP_PASS)");
  }
  return nodeMailer.createTransport({
    host: CONFIG.SMTP_HOST,
    port: CONFIG.SMTP_PORT,
    secure: CONFIG.SMTP_PORT === 465,
    auth: { user: CONFIG.SMTP_USER, pass: CONFIG.SMTP_PASS },
  });
}
