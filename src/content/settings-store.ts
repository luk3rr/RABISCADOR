/*
 * Filename: src/content/settings-store.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from '../core/settings';

const KEY = 'settings';

/** Where the settings live between sessions; replaced by a fake in tests. */
export interface SettingsStore {
  load(): Promise<Settings>;
  save(settings: Settings): Promise<void>;
}

/** The store backed by `browser.storage.local` (data never leaves the device). */
export const browserSettingsStore: SettingsStore = {
  async load() {
    const stored = await browser.storage.local.get(KEY);
    return sanitizeSettings(stored[KEY]);
  },
  async save(settings) {
    await browser.storage.local.set({ [KEY]: settings });
  },
};

/** A store that remembers nothing, used until the real one is wired in. */
export const nullSettingsStore: SettingsStore = {
  load: () => Promise.resolve(DEFAULT_SETTINGS),
  save: () => Promise.resolve(),
};
