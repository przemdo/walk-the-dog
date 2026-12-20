import { connection } from "next/server";

import { checkHealth, pingDatabase } from "@/server/health";

export async function GET() {
  // Always answer per request. Without this, Cache Components could prerender
  // the response at build time. It must stay outside checkHealth's try/catch,
  // which would otherwise swallow the prerender bail-out.
  await connection();

  const { httpStatus, body } = await checkHealth({
    ping: () => pingDatabase(),
  });

  return Response.json(body, {
    status: httpStatus,
    headers: { "Cache-Control": "no-store" },
  });
}
