import type { ReactNode } from "react";
import { prerenderToNodeStream } from "react-dom/static";

/**
 * Renders a whole document to a string for static HTML: waits for every
 * Suspense boundary and lazy route, and writes the content in place (no
 * streaming placeholders or swap scripts), so the page reads without JS.
 * Any render error fails the build rather than shipping half a page.
 */
export const renderDocumentToString = async (
  element: ReactNode,
  { timeoutMs = 30_000 }: { timeoutMs?: number } = {},
): Promise<string> => {
  let failed: unknown;
  const { prelude } = await prerenderToNodeStream(element, {
    signal: AbortSignal.timeout(timeoutMs),
    // Never outline a finished Suspense boundary into a hidden segment that a
    // script swaps in later: static HTML keeps all content in place.
    progressiveChunkSize: Number.POSITIVE_INFINITY,
    onError(error) {
      failed ??= error;
    },
  });
  if (failed) throw failed;
  const chunks: Buffer[] = [];
  for await (const chunk of prelude) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
};

/** Inserts HTML right after the first tag matching `after` (or before </head>). */
export const insertIntoHead = (
  html: string,
  fragment: string,
  after?: RegExp,
): string => {
  const match = after ? after.exec(html) : null;
  if (match) {
    const at = match.index + match[0].length;
    return `${html.slice(0, at)}${fragment}${html.slice(at)}`;
  }
  const at = html.indexOf("</head>");
  return at === -1 ? html : `${html.slice(0, at)}${fragment}${html.slice(at)}`;
};
