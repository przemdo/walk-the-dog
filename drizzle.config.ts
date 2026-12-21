import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

import { parseDatabaseEnv } from "./src/lib/env";

// Load .env, .env.local etc. the same way Next.js does.
loadEnvConfig(process.cwd());

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  casing: "snake_case",
  dbCredentials: { url: parseDatabaseEnv(process.env).DATABASE_URL },
  strict: true,
  verbose: true,
});
