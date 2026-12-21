import type { Auth } from "@/server/auth";

import { TEST_APP_URL } from "./auth";

/**
 * Sends a request to the auth HTTP API, the way a browser or a client
 * bypassing the UI would.
 */
export async function callAuth(
  auth: Auth,
  path: string,
  {
    method = "POST",
    body,
    headers,
    ip = "203.0.113.7",
    origin = TEST_APP_URL,
  }: {
    method?: "GET" | "POST";
    body?: unknown;
    headers?: Headers;
    ip?: string;
    /** The request's Origin header and the host it is sent to. */
    origin?: string;
  } = {},
): Promise<{
  status: number;
  json: Record<string, unknown> | null;
  response: Response;
}> {
  const requestHeaders = new Headers(headers);
  requestHeaders.set("origin", origin);
  requestHeaders.set("x-forwarded-for", ip);
  if (body !== undefined)
    requestHeaders.set("content-type", "application/json");
  const response = await auth.handler(
    new Request(`${origin}/api/auth${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
  const text = await response.clone().text();
  let json: Record<string, unknown> | null = null;
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    json = null;
  }
  return { status: response.status, json, response };
}
