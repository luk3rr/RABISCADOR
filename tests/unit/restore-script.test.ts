/*
 * Filename: tests/unit/restore-script.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sendMessage = vi.fn(() => Promise.resolve(true));
let stored: Record<string, unknown>;

beforeEach(() => {
  vi.resetModules();
  sendMessage.mockClear();
  stored = {};
  vi.stubGlobal('browser', {
    storage: { local: { get: () => Promise.resolve(stored) } },
    runtime: { sendMessage },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

async function run(): Promise<void> {
  await import('../../src/content/restore');
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('restore.js', () => {
  it('asks the background to restore only when the page has saved drawings', async () => {
    stored = {
      settings: { saveEnabled: true },
      pageIndex: { pages: { [`${location.origin}${location.pathname}${location.search}`]: {} } },
    };
    await run();
    expect(sendMessage).toHaveBeenCalledWith({ type: 'restore' });
  });

  it('stays quiet for a page without saved drawings', async () => {
    stored = { settings: { saveEnabled: true }, pageIndex: { pages: { 'https://other/': {} } } };
    await run();
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('stays quiet when saving is off', async () => {
    stored = {
      settings: { saveEnabled: false },
      pageIndex: { pages: { [`${location.origin}${location.pathname}`]: {} } },
    };
    await run();
    expect(sendMessage).not.toHaveBeenCalled();
  });
});
