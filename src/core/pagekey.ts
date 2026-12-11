/*
 * Filename: src/core/pagekey.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/**
 * The storage key of a page: origin, path and query without the fragment (anchors change without
 * changing the page). The host is lowercase and default ports are dropped by `URL`. Returns null
 * for anything that is not an http(s) page, so nothing else is ever saved.
 */
export function pageKey(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  return `${parsed.origin}${parsed.pathname}${parsed.search}`;
}
