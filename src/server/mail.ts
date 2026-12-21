import nodemailer from "nodemailer";

import { getEnv } from "@/lib/env";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

/** Sends one email and resolves only once the server has accepted it. */
export type Mailer = { send(message: MailMessage): Promise<void> };

type Transport = {
  sendMail(mail: MailMessage & { from: string }): Promise<unknown>;
};

type SmtpOptions = {
  smtpUrl: string;
  from: string;
  /** Builds the SMTP transport; replaced in tests. */
  createTransport?: (url: string) => Transport;
};

/**
 * A mailer that sends through SMTP: Mailpit locally and in tests, the
 * provider's SMTP endpoint in production. Sending is awaited, because a
 * serverless function may stop as soon as it has responded.
 */
export function createSmtpMailer({
  smtpUrl,
  from,
  createTransport = (url) => nodemailer.createTransport(url),
}: SmtpOptions): Mailer {
  const transport = createTransport(smtpUrl);
  return {
    async send(message) {
      await transport.sendMail({ from, ...message });
    },
  };
}

let mailer: Mailer | undefined;

/** The app's mailer, configured from SMTP_URL and MAIL_FROM on first use. */
export function getMailer(): Mailer {
  if (!mailer) {
    const env = getEnv();
    mailer = createSmtpMailer({ smtpUrl: env.SMTP_URL, from: env.MAIL_FROM });
  }
  return mailer;
}
