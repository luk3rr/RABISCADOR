/*
 * Filename: src/content/main.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import {
  isActivateMessage,
  isShowRestoredMessage,
  isToggleMessage,
  type CaptureResponse,
  type PlatformResponse,
  type ToggleResponse,
} from '../shared/messages';
import { PageRepository } from '../storage/repository';
import { App } from './app';
import { browserSettingsStore } from './settings-store';

declare global {
  var __rabiscador: App | undefined;
}

// The content script can be injected more than once; only the first run sets itself up.
if (globalThis.__rabiscador === undefined) {
  const overlay = new App(
    document,
    window,
    browserSettingsStore,
    (message) => browser.runtime.sendMessage(message) as Promise<CaptureResponse>,
    new PageRepository(browser.storage.local),
    () =>
      browser.runtime
        .sendMessage({ type: 'platform' })
        .then((response) => (response as PlatformResponse).android),
  );
  overlay.onActiveChange = (active) => {
    void browser.runtime.sendMessage({ type: 'active-changed', active }).catch(() => undefined);
  };
  globalThis.__rabiscador = overlay;
  browser.runtime.onMessage.addListener((message: unknown): Promise<ToggleResponse> | undefined => {
    if (isShowRestoredMessage(message)) {
      void overlay.showRestored();
      return undefined;
    }
    if (isActivateMessage(message)) {
      overlay.activate();
      return Promise.resolve({ active: true });
    }
    if (!isToggleMessage(message)) return undefined;
    return Promise.resolve({ active: overlay.toggle() });
  });
}
