import { describe, expect, it } from "vitest";

import {
  authErrorMessage,
  emailError,
  MESSAGES,
  nameError,
  newPasswordError,
  safeNextPath,
  validateLogIn,
  validateSignUp,
} from "./accounts";

describe("validateSignUp", () => {
  it("accepts a name, a valid email and an 8-character password", () => {
    expect(
      validateSignUp({
        name: "Alex",
        email: "alex@example.com",
        password: "12345678",
      }),
    ).toEqual({});
  });

  it("rejects a 7-character password", () => {
    expect(
      validateSignUp({ name: "Alex", email: "a@b.co", password: "1234567" }),
    ).toEqual({ password: "The password must be at least 8 characters." });
  });

  it("marks an empty name and a malformed email", () => {
    expect(
      validateSignUp({
        name: "  ",
        email: "not-an-email",
        password: "12345678",
      }),
    ).toEqual({
      name: "Enter your name.",
      email: "Enter a valid email address.",
    });
  });
});

describe("field checks", () => {
  it("requires an email", () => {
    expect(emailError("")).toBe("Enter your email address.");
  });

  it("limits the password to 128 characters", () => {
    expect(newPasswordError("x".repeat(128))).toBeUndefined();
    expect(newPasswordError("x".repeat(129))).toBe(
      "The password must be at most 128 characters.",
    );
  });

  it("limits the name to 100 characters", () => {
    expect(nameError("x".repeat(100))).toBeUndefined();
    expect(nameError("x".repeat(101))).toMatch(/at most 100/);
  });
});

describe("validateLogIn", () => {
  it("needs an email and a password", () => {
    expect(validateLogIn({ email: "", password: "" })).toEqual({
      email: "Enter your email address.",
      password: "Enter your password.",
    });
    expect(validateLogIn({ email: "a@b.co", password: "x" })).toEqual({});
  });
});

describe("authErrorMessage", () => {
  it("uses one message for every credential failure", () => {
    for (const code of [
      "INVALID_EMAIL_OR_PASSWORD",
      "INVALID_PASSWORD",
      "INVALID_EMAIL",
    ]) {
      expect(authErrorMessage({ code, status: 401 })).toBe(
        "Email or password is incorrect",
      );
    }
  });

  it("says an account already exists", () => {
    expect(authErrorMessage({ code: "USER_ALREADY_EXISTS" })).toBe(
      MESSAGES.emailTaken,
    );
    expect(
      authErrorMessage({ code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" }),
    ).toBe(MESSAGES.emailTaken);
  });

  it("asks to try later when rate-limited", () => {
    expect(authErrorMessage({ status: 429 })).toBe(
      "Too many attempts, try again later.",
    );
  });

  it("explains password, name and token errors from the server", () => {
    expect(authErrorMessage({ code: "PASSWORD_TOO_SHORT" })).toMatch(
      /at least 8/,
    );
    expect(authErrorMessage({ code: "PASSWORD_TOO_LONG" })).toMatch(
      /at most 128/,
    );
    expect(authErrorMessage({ code: "NAME_REQUIRED" })).toBe(
      "Enter your name.",
    );
    expect(authErrorMessage({ code: "NAME_TOO_LONG" })).toMatch(/at most 100/);
    expect(authErrorMessage({ code: "INVALID_TOKEN" })).toBe(
      MESSAGES.linkInvalid,
    );
    expect(authErrorMessage({ code: "TOKEN_EXPIRED" })).toBe(
      MESSAGES.linkInvalid,
    );
  });

  it("falls back to a generic message", () => {
    expect(authErrorMessage({ code: "SOMETHING_ELSE" })).toBe(MESSAGES.generic);
    expect(authErrorMessage({})).toBe(MESSAGES.generic);
  });
});

describe("safeNextPath", () => {
  it("keeps paths inside the app", () => {
    expect(safeNextPath("/invite/abc")).toBe("/invite/abc");
  });

  it("falls back to home for missing or outside URLs", () => {
    for (const next of [
      null,
      undefined,
      "",
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
    ]) {
      expect(safeNextPath(next)).toBe("/");
    }
  });
});
