// Field checks and error messages for the account forms. Plain functions with
// no server-only imports: the forms run them in the browser, and Better Auth
// enforces the same limits on the server (see src/server/auth.ts).

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_NAME_LENGTH = 100;

export type AccountField = "name" | "email" | "password";
export type FieldErrors = Partial<Record<AccountField, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailError(email: string): string | undefined {
  if (!email.trim()) return "Enter your email address.";
  if (!EMAIL_PATTERN.test(email.trim())) return "Enter a valid email address.";
  return undefined;
}

export function newPasswordError(password: string): string | undefined {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `The password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `The password must be at most ${MAX_PASSWORD_LENGTH} characters.`;
  }
  return undefined;
}

export function nameError(name: string): string | undefined {
  if (!name.trim()) return "Enter your name.";
  if (name.trim().length > MAX_NAME_LENGTH) {
    return `The name must be at most ${MAX_NAME_LENGTH} characters.`;
  }
  return undefined;
}

function compact(errors: FieldErrors): FieldErrors {
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message !== undefined),
  ) as FieldErrors;
}

export function validateSignUp(input: {
  name: string;
  email: string;
  password: string;
}): FieldErrors {
  return compact({
    name: nameError(input.name),
    email: emailError(input.email),
    password: newPasswordError(input.password),
  });
}

export function validateLogIn(input: {
  email: string;
  password: string;
}): FieldErrors {
  return compact({
    email: emailError(input.email),
    password: input.password ? undefined : "Enter your password.",
  });
}

export const MESSAGES = {
  credentials: "Email or password is incorrect",
  emailTaken: "An account with this email already exists.",
  tooMany: "Too many attempts, try again later.",
  linkInvalid: "This link is no longer valid.",
  resetSent:
    "If an account exists for this email, we've sent a link to reset the password.",
  currentPassword: "Current password is incorrect.",
  signedOut: "You've been signed out.",
  generic: "Something went wrong. Please try again.",
} as const;

/** An error as Better Auth's client returns it. */
export type AuthClientError = {
  code?: string;
  status?: number;
  message?: string;
};

/**
 * The message a form shows for an error from Better Auth. Credential
 * failures share one message, so it never reveals which part was wrong.
 */
export function authErrorMessage(error: AuthClientError): string {
  if (error.status === 429) return MESSAGES.tooMany;
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
    case "INVALID_EMAIL":
      return MESSAGES.credentials;
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return MESSAGES.emailTaken;
    case "PASSWORD_TOO_SHORT":
      return newPasswordError("") as string;
    case "PASSWORD_TOO_LONG":
      return newPasswordError("x".repeat(MAX_PASSWORD_LENGTH + 1)) as string;
    case "NAME_REQUIRED":
      return nameError("") as string;
    case "NAME_TOO_LONG":
      return nameError("x".repeat(MAX_NAME_LENGTH + 1)) as string;
    case "INVALID_TOKEN":
    case "TOKEN_EXPIRED":
      return MESSAGES.linkInvalid;
    default:
      return MESSAGES.generic;
  }
}

/**
 * Where to go after signing in: a path inside the app, never another site.
 * Anything else falls back to the home page.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  if (next.includes("\\")) return "/";
  return next;
}
