"use client";

/**
 * A script that runs while the browser parses the server's HTML, before the
 * first paint. On the client it renders as text/plain, so React neither
 * runs it again nor warns about script tags. See the Next.js guide
 * "Preventing flash before hydration".
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
