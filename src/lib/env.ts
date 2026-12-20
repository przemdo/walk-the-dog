import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "DATABASE_URL must be a postgres:// or postgresql:// URL",
  }),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates environment variables. Throws one error listing every problem,
 * without echoing the values (they may contain passwords).
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration. ${problems}`);
  }
  return result.data;
}

let cached: Env | undefined;

/** Reads and validates `process.env` once, on first use. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
