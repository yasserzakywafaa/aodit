import { ContactAdminEmailData, ContactUserEmailData } from "../email/types";
import {
  generateContactAdminPlainText,
  generateContactUserPlainText,
} from "../email/utils/plainTextGenerator";

import CONFIG from "../../config";
import { createSmtpTransporter, emailFrom } from "../email/utils/sendEmail";
import { renderEmailTemplate } from "../email/emailTemplateService";

export interface ContactFormState {
  name: string;
  company?: string;
  email: string;
  message: string;
}

type ContactSupportParams = ContactFormState;

export const handleContactSupport = async (props: ContactSupportParams) => {
  const { name, company, email, message } = props;

  // Prepare admin email data
  const adminEmailData: ContactAdminEmailData = {
    name,
    company,
    email,
    message,
    appUrl: CONFIG.APP_URL,
  };

  // Prepare user email data
  const userEmailData: ContactUserEmailData = {
    name,
    message,
    appUrl: CONFIG.APP_URL,
  };

  // Where the message goes; no fallback to the sender or any other address.
  const adminEmail = CONFIG.CONTACT_FORWARD_TO;
  if (!adminEmail) {
    console.error("CONTACT_FORWARD_TO is not set");
    throw new Error(
      "Email configuration error: CONTACT_FORWARD_TO is not configured",
    );
  }
  const transporter = createSmtpTransporter();

  // Generate HTML content using Handlebars templates
  const adminHtmlContent = renderEmailTemplate(
    "contactAdminNotification",
    adminEmailData,
  );
  const userHtmlContent = renderEmailTemplate(
    "contactUserConfirmation",
    userEmailData,
  );

  // Generate plain text fallbacks
  const adminTextContent = generateContactAdminPlainText(adminEmailData);
  const userTextContent = generateContactUserPlainText(userEmailData);

  const mailOptionsAdmin = {
    from: emailFrom(),
    to: adminEmail,
    subject: `Contact request`,
    text: adminTextContent,
    html: adminHtmlContent,
    replyTo: email,
  };

  const mailOptionsUser = {
    from: emailFrom(),
    to: email,
    subject: "Thank you for contacting us!",
    text: userTextContent,
    html: userHtmlContent,
  };

  // The message to us must arrive, or the request fails.
  await transporter.sendMail(mailOptionsAdmin);

  // The visitor's confirmation is best effort (as on the SwissLII website).
  try {
    await transporter.sendMail(mailOptionsUser);
  } catch (error) {
    console.error("Contact confirmation email failed:", error);
  }
};
