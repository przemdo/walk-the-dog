// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const createTransport = vi.hoisted(() => vi.fn());
vi.mock("nodemailer", () => ({ default: { createTransport } }));

import { createSmtpMailer } from "./mail";

const message = {
  to: "sam@example.com",
  subject: "Hello",
  text: "Hi",
  html: "<p>Hi</p>",
};

describe("createSmtpMailer", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    createTransport.mockReset();
  });

  it("builds the transport from the SMTP URL and sends with the sender", async () => {
    const sendMail = vi.fn().mockResolvedValue({});
    const factory = vi.fn().mockReturnValue({ sendMail });
    const mailer = createSmtpMailer({
      smtpUrl: "smtp://localhost:1025",
      from: "Walk the Dog <no-reply@example.com>",
      createTransport: factory,
    });

    await mailer.send(message);

    expect(factory).toHaveBeenCalledWith("smtp://localhost:1025");
    expect(sendMail).toHaveBeenCalledWith({
      from: "Walk the Dog <no-reply@example.com>",
      ...message,
    });
  });

  it("rejects when the SMTP server refuses the message", async () => {
    const mailer = createSmtpMailer({
      smtpUrl: "smtp://localhost:1025",
      from: "x@example.com",
      createTransport: () => ({
        sendMail: () => Promise.reject(new Error("connection refused")),
      }),
    });

    await expect(mailer.send(message)).rejects.toThrow("connection refused");
  });

  it("uses nodemailer by default", () => {
    createTransport.mockReturnValue({ sendMail: vi.fn() });
    createSmtpMailer({
      smtpUrl: "smtps://u:p@smtp.example.com:465",
      from: "x",
    });
    expect(createTransport).toHaveBeenCalledWith(
      "smtps://u:p@smtp.example.com:465",
    );
  });

  it("getMailer configures one mailer from the environment", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@localhost:5432/db");
    vi.stubEnv("BETTER_AUTH_SECRET", "x".repeat(32));
    vi.stubEnv("SMTP_URL", "smtp://mail.example.com:1025");
    vi.stubEnv("MAIL_FROM", "Walk the Dog <no-reply@example.com>");
    const sendMail = vi.fn().mockResolvedValue({});
    createTransport.mockReturnValue({ sendMail });

    const { getMailer } = await import("./mail");
    const mailer = getMailer();
    await mailer.send(message);

    expect(getMailer()).toBe(mailer);
    expect(createTransport).toHaveBeenCalledTimes(1);
    expect(createTransport).toHaveBeenCalledWith(
      "smtp://mail.example.com:1025",
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: "Walk the Dog <no-reply@example.com>" }),
    );
  });
});
