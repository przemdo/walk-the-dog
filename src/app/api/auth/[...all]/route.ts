import { toNextJsHandler } from "better-auth/next-js";

import { getAuth } from "@/server/auth";

// Better Auth's HTTP API. The instance is created on the first request, so
// building the app doesn't need the auth environment variables.
export const { GET, POST } = toNextJsHandler((request) =>
  getAuth().handler(request),
);
