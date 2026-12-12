/*
 * Filename: src/background/keep-on.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** The browser calls the keep-on logic needs; injected so it can be tested without a browser. */
export interface KeepOnApi {
  /** The origin remembered for a tab where Rabiscador is on (kept in memory for the session). */
  getOrigin(tabId: number): Promise<string | undefined>;
  setOrigin(tabId: number, origin: string): Promise<void>;
  removeOrigin(tabId: number): Promise<void>;
  hasHostPermission(): Promise<boolean>;
  /** Injects the content script and asks it to turn on. */
  activate(tabId: number): Promise<void>;
}

/** The origin of a web page address, or undefined for anything else (about:, file:, ...). */
export function originOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.origin : undefined;
  } catch {
    return undefined;
  }
}

/** The content script turned on or off in a tab: remember the site, or forget the tab. */
export async function recordActive(
  api: KeepOnApi,
  tabId: number,
  url: string | undefined,
  active: boolean,
): Promise<void> {
  const origin = originOf(url);
  if (active && origin) await api.setOrigin(tabId, origin);
  else await api.removeOrigin(tabId);
}

/**
 * A tab finished loading. When Rabiscador was on in it and the page is on the same site, turn it
 * on again (a reload drops the content script). On another site the memory is dropped, so the
 * bar never follows the user to a site they did not draw on. Needs the optional all-sites
 * permission; without it nothing happens and the memory is kept.
 */
export async function onTabLoaded(
  api: KeepOnApi,
  tabId: number,
  url: string | undefined,
): Promise<'reactivated' | 'forgotten' | 'skipped'> {
  const remembered = await api.getOrigin(tabId);
  if (remembered === undefined) return 'skipped';
  if (url === undefined) return 'skipped'; // the address is hidden without host access
  if (originOf(url) !== remembered) {
    await api.removeOrigin(tabId);
    return 'forgotten';
  }
  if (!(await api.hasHostPermission())) return 'skipped';
  await api.activate(tabId);
  return 'reactivated';
}

export async function onTabClosed(api: KeepOnApi, tabId: number): Promise<void> {
  await api.removeOrigin(tabId);
}
