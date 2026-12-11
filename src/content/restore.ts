/*
 * Filename: src/content/restore.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { pageKey } from '../core/pagekey';

/**
 * The only script registered for every page (once the user allows it): it looks at whether this
 * page has saved drawings and, only then, asks the background to show them. It reads nothing but
 * the index, sends nothing out of the browser and draws nothing itself (ADR-4).
 */
async function main(): Promise<void> {
  const key = pageKey(location.href);
  if (key === null) return;
  const stored = await browser.storage.local.get(['settings', 'pageIndex']);
  const settings = stored['settings'] as { saveEnabled?: unknown } | undefined;
  const index = stored['pageIndex'] as { pages?: Record<string, unknown> } | undefined;
  if (settings?.saveEnabled !== true || !index?.pages || !(key in index.pages)) return;
  await browser.runtime.sendMessage({ type: 'restore' });
}

void main().catch(() => undefined);
