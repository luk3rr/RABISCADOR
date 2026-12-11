/*
 * Filename: tests/unit/settings-store.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserSettingsStore, nullSettingsStore } from '../../src/content/settings-store';
import { DEFAULT_SETTINGS } from '../../src/core/settings';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('settings store (FR-17)', () => {
  it('saves to and loads from storage.local, sanitizing what comes back', async () => {
    const data: Record<string, unknown> = {};
    vi.stubGlobal('browser', {
      storage: {
        local: {
          get: (key: string) => Promise.resolve(key in data ? { [key]: data[key] } : {}),
          set: (values: Record<string, unknown>) => {
            Object.assign(data, values);
            return Promise.resolve();
          },
        },
      },
    });
    expect(await browserSettingsStore.load()).toEqual(DEFAULT_SETTINGS);
    await browserSettingsStore.save({ ...DEFAULT_SETTINGS, glow: 9, tool: 'rect' });
    const loaded = await browserSettingsStore.load();
    expect(loaded.glow).toBe(9);
    expect(loaded.tool).toBe('rect');
    data['settings'] = { glow: 9999, tool: 'nope' };
    const bad = await browserSettingsStore.load();
    expect(bad.glow).toBeLessThanOrEqual(30);
    expect(bad.tool).toBe(DEFAULT_SETTINGS.tool);
  });

  it('has a null store that remembers nothing', async () => {
    await nullSettingsStore.save({ ...DEFAULT_SETTINGS, glow: 5 });
    expect(await nullSettingsStore.load()).toEqual(DEFAULT_SETTINGS);
  });
});
