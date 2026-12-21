// Used only by the Better Auth CLI to generate the Drizzle schema:
//   npx auth@1.7.31 generate --config auth.config.ts --output src/db/auth-schema.ts
// The values below are placeholders; nothing connects or sends email.
import { createDb } from "./src/db/client";
import { createAuth } from "./src/server/auth";

export const auth = createAuth({
  db: createDb("postgres://localhost:5432/schema_generation_only"),
  mailer: { send: async () => {} },
  baseURL: "http://localhost:3000",
  secret: "schema-generation-only-0123456789abcdef",
  rateLimit: true,
});
