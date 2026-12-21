import { describe, expect, it } from "vitest";

import {
  escapeHtml,
  invitationEmail,
  invitationUrl,
  passwordResetEmail,
  passwordResetUrl,
} from "./emails";

const APP_URL = "https://dog.example.com";

describe("escapeHtml", () => {
  it("escapes the characters that matter in HTML", () => {
    expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`)).toBe(
      "&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;",
    );
  });
});

describe("links", () => {
  it("builds the invitation link from the app URL", () => {
    expect(invitationUrl(APP_URL, "abc123")).toBe(
      "https://dog.example.com/invite/abc123",
    );
  });

  it("builds the reset link with the token in the query", () => {
    expect(passwordResetUrl(APP_URL, "t/k n")).toBe(
      "https://dog.example.com/reset-password?token=t%2Fk%20n",
    );
  });
});

describe("invitationEmail", () => {
  const email = invitationEmail({
    appUrl: APP_URL,
    to: "sam@example.com",
    invitationId: "inv1",
    familyName: "The Smiths",
    inviterName: "Alex",
    role: "child",
  });

  it("is addressed to the invited person", () => {
    expect(email.to).toBe("sam@example.com");
    expect(email.subject).toBe("Join The Smiths on Walk the Dog");
  });

  it("names the family, the inviter and the role, with the link", () => {
    for (const body of [email.text, email.html]) {
      expect(body).toContain("The Smiths");
      expect(body).toContain("Alex");
      expect(body).toContain("as a child");
      expect(body).toContain("https://dog.example.com/invite/inv1");
    }
  });

  it("says a parent invitation is for a parent", () => {
    const parent = invitationEmail({
      appUrl: APP_URL,
      to: "x@example.com",
      invitationId: "inv2",
      familyName: "F",
      inviterName: "A",
      role: "parent",
    });
    expect(parent.text).toContain("as a parent");
  });

  it("escapes names in the HTML version", () => {
    const html = invitationEmail({
      appUrl: APP_URL,
      to: "x@example.com",
      invitationId: "inv3",
      familyName: "<script>",
      inviterName: "A & B",
      role: "child",
    }).html;
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("A &amp; B");
  });
});

describe("passwordResetEmail", () => {
  const email = passwordResetEmail({
    appUrl: APP_URL,
    to: "alex@example.com",
    name: "Alex",
    token: "tok123",
  });

  it("contains the reset link and the 1-hour expiry", () => {
    expect(email.to).toBe("alex@example.com");
    expect(email.subject).toBe("Reset your Walk the Dog password");
    for (const body of [email.text, email.html]) {
      expect(body).toContain(
        "https://dog.example.com/reset-password?token=tok123",
      );
      expect(body).toContain("expires in 1 hour");
      expect(body).toContain("Alex");
    }
  });
});
