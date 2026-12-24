import nodemailer from "nodemailer";
import { env } from "@/lib/env";
import { logServerError } from "@/lib/safe-log";

export type EmailDeliveryStatus = "SENT" | "LOGGED" | "FAILED";

export function isSmtpConfigured() {
  return Boolean(env.SMTP_HOST && env.SMTP_FROM);
}

export function smtpStatusLabel() {
  if (!isSmtpConfigured()) {
    return "SMTP is not configured. Emails are saved in the outbox until SMTP_HOST and SMTP_FROM are set.";
  }
  return `SMTP is ready. Mail is sent from ${env.SMTP_FROM}.`;
}

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ status: EmailDeliveryStatus; error: string | null }> {
  if (!isSmtpConfigured()) {
    return { status: "LOGGED", error: null };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: env.SMTP_SECURE ?? false,
      auth:
        env.SMTP_USER && env.SMTP_PASS
          ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
          : undefined,
    });
    await transporter.sendMail({
      from: env.SMTP_FROM,
      to: input.to,
      subject: input.subject,
      text: input.text,
    });
    return { status: "SENT", error: null };
  } catch (error) {
    logServerError("email.send", error);
    return {
      status: "FAILED",
      error: error instanceof Error ? error.message : "Unable to send email.",
    };
  }
}

export function issueEmailBody(input: {
  message: string;
  href: string;
}) {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return `${input.message}\n\nOpen the issue: ${base}${input.href}\n`;
}
