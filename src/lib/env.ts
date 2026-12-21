import { z } from "zod";

const databaseUrl = z.url({
  protocol: /^postgres(ql)?$/,
  error: "DATABASE_URL must be a postgres:// or postgresql:// URL",
});

const databaseEnvSchema = z.object({ DATABASE_URL: databaseUrl });

const envSchema = z
  .object({
    DATABASE_URL: databaseUrl,
    BETTER_AUTH_SECRET: z
      .string({ error: "BETTER_AUTH_SECRET is required" })
      .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
    SMTP_URL: z.url({
      protocol: /^smtps?$/,
      error: "SMTP_URL must be an smtp:// or smtps:// URL",
    }),
    MAIL_FROM: z
      .string({ error: "MAIL_FROM is required" })
      .min(3, "MAIL_FROM is required"),
    APP_URL: z
      .url({
        protocol: /^https?$/,
        error: "APP_URL must be an http:// or https:// URL",
      })
      .optional(),
    AUTH_RATE_LIMIT: z
      .enum(["on", "off"], { error: 'AUTH_RATE_LIMIT must be "on" or "off"' })
      .optional(),
    VERCEL_ENV: z.string().optional(),
    VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
    VERCEL_BRANCH_URL: z.string().optional(),
    VERCEL_URL: z
      .string()
      .regex(/^[a-z0-9.-]+(:\d+)?\/?$/i, {
        error: "VERCEL_URL must be a host name without a scheme",
      })
      .optional(),
  })
  .refine(
    (env) =>
      !(env.AUTH_RATE_LIMIT === "off" && env.VERCEL_ENV === "production"),
    {
      path: ["AUTH_RATE_LIMIT"],
      message: "AUTH_RATE_LIMIT=off is not allowed in production",
    },
  );

export type Env = z.infer<typeof envSchema>;
export type DatabaseEnv = z.infer<typeof databaseEnvSchema>;

function parseWith<T>(
  schema: z.ZodType<T>,
  source: Record<string, string | undefined>,
): T {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration. ${problems}`);
  }
  return result.data;
}

/**
 * Validates every environment variable the app reads. Throws one error
 * listing every problem, without echoing the values (they may be secrets).
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  return parseWith(envSchema, source);
}

/** Validates only what database access needs, for migrations and the client. */
export function parseDatabaseEnv(
  source: Record<string, string | undefined>,
): DatabaseEnv {
  return parseWith(databaseEnvSchema, source);
}

/**
 * The public URL of the app, used for links in emails and as the auth base
 * URL: APP_URL if set, otherwise the Vercel production or branch URL, and
 * http://localhost:3000 for local development.
 */
export function resolveAppUrl(env: Env): string {
  const url = env.APP_URL
    ? env.APP_URL
    : env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
      : env.VERCEL_ENV && env.VERCEL_BRANCH_URL
        ? `https://${env.VERCEL_BRANCH_URL}`
        : "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

/**
 * Origins that auth trusts besides the app URL. On a Vercel preview that is
 * the deployment's unique URL, so log-in works there as well as at the branch
 * URL. Production and local runs trust nothing extra.
 */
export function resolveTrustedOrigins(env: Env): string[] {
  if (env.VERCEL_ENV !== "preview" || !env.VERCEL_URL) return [];
  const host = env.VERCEL_URL.toLowerCase().replace(/\/$/, "");
  return [`https://${host}`];
}

/**
 * Whether sign-in, sign-up and password-reset requests are rate-limited:
 * on in production builds unless AUTH_RATE_LIMIT=off, which env validation
 * refuses on Vercel production.
 */
export function isRateLimitEnabled(
  env: Env,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  if (env.AUTH_RATE_LIMIT) return env.AUTH_RATE_LIMIT === "on";
  return nodeEnv === "production";
}

let cached: Env | undefined;

/** Reads and validates `process.env` once, on first use. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}

let cachedDatabase: DatabaseEnv | undefined;

/** Reads and validates the database variables once, on first use. */
export function getDatabaseEnv(): DatabaseEnv {
  cachedDatabase ??= parseDatabaseEnv(process.env);
  return cachedDatabase;
}
