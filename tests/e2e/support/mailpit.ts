import { expect } from "@playwright/test";

import { MAILPIT_URL } from "../../test-env";

type Summary = { ID: string; Subject: string; Created: string };
type Message = { ID: string; Subject: string; Text: string; HTML: string };

async function search(to: string): Promise<Summary[]> {
  const query = encodeURIComponent(`to:"${to}"`);
  const response = await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`);
  if (!response.ok)
    throw new Error(`Mailpit search failed: ${response.status}`);
  const body = (await response.json()) as { messages: Summary[] };
  return body.messages;
}

/**
 * Waits until Mailpit holds at least `count` emails to an address and returns
 * the newest. Each test uses its own addresses, so parallel tests never see
 * each other's mail.
 */
export async function waitForEmail(
  to: string,
  { count = 1, timeout = 15_000 }: { count?: number; timeout?: number } = {},
): Promise<Message> {
  let messages: Summary[] = [];
  await expect
    .poll(
      async () => {
        messages = await search(to);
        return messages.length;
      },
      { timeout, message: `waiting for ${count} email(s) to ${to}` },
    )
    .toBeGreaterThanOrEqual(count);
  // Mailpit lists the newest message first.
  const response = await fetch(
    `${MAILPIT_URL}/api/v1/message/${messages[0].ID}`,
  );
  return (await response.json()) as Message;
}

/** The first link in an email's text that starts with the given URL path. */
export function linkIn(message: Message, path: string): string {
  const match = message.Text.match(
    new RegExp(`https?://[^\\s]+${path}[^\\s]*`),
  );
  if (!match) throw new Error(`no ${path} link in "${message.Subject}"`);
  return match[0];
}
