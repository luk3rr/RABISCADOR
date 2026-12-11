/*
 * Filename: src/background/main.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { isCaptureMessage, isRestoreMessage, type CaptureResponse } from '../shared/messages';
import { toggleInTab, type ActivationApi } from './activate';
import { captureForTab, type CaptureApi } from './capture';
import {
  AUTO_RESTORE_KEY,
  RESTORE_SCRIPT_ID,
  restoreInTab,
  syncRestoreRegistration,
  type RestoreApi,
} from './restore';

const api: ActivationApi = {
  sendToggle: (tabId, message) => browser.tabs.sendMessage(tabId, message) as Promise<never>,
  inject: async (tabId) => {
    await browser.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  },
};

browser.action.onClicked.addListener((tab) => {
  if (tab.id === undefined) return;
  void toggleInTab(api, tab.id);
});

const captureApi: CaptureApi = {
  captureVisible: (windowId, scale) =>
    browser.tabs.captureVisibleTab(windowId, { format: 'png', ...(scale ? { scale } : {}) }),
  captureRect: (tabId, rect, scale) =>
    browser.tabs.captureTab(tabId, {
      format: 'png',
      rect: { x: rect.x, y: rect.y, width: rect.w, height: rect.h },
      ...(scale ? { scale } : {}),
    }),
};

const ALL_URLS = { origins: ['<all_urls>'] };

const restoreApi: RestoreApi = {
  hasHostPermission: () => browser.permissions.contains(ALL_URLS),
  autoRestoreWanted: async () => {
    const stored = await browser.storage.local.get(AUTO_RESTORE_KEY);
    return stored[AUTO_RESTORE_KEY] === true;
  },
  isRegistered: async () =>
    (await browser.scripting.getRegisteredContentScripts({ ids: [RESTORE_SCRIPT_ID] })).length > 0,
  register: () =>
    browser.scripting.registerContentScripts([
      {
        id: RESTORE_SCRIPT_ID,
        matches: ['<all_urls>'],
        js: ['restore.js'],
        runAt: 'document_idle',
        persistAcrossSessions: true,
      },
    ]),
  unregister: () => browser.scripting.unregisterContentScripts({ ids: [RESTORE_SCRIPT_ID] }),
  injectRestore: async (tabId) => {
    // Injecting twice is harmless (the script sets itself up once); then ask it to show the page.
    await browser.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    await browser.tabs.sendMessage(tabId, { type: 'show-restored' });
  },
};

browser.runtime.onMessage.addListener(
  (message: unknown, sender): Promise<CaptureResponse | boolean> | undefined => {
    if (isCaptureMessage(message)) return captureForTab(captureApi, sender.tab ?? {}, message);
    if (isRestoreMessage(message) && sender.tab?.id !== undefined) {
      return restoreInTab(restoreApi, sender.tab.id);
    }
    return undefined;
  },
);

const resync = (): void => {
  void syncRestoreRegistration(restoreApi).catch(() => undefined);
};
resync();
browser.runtime.onStartup.addListener(resync);
browser.runtime.onInstalled.addListener(resync);
browser.permissions.onAdded.addListener(resync);
browser.permissions.onRemoved.addListener(resync);
browser.storage.onChanged.addListener((changes) => {
  if (AUTO_RESTORE_KEY in changes) resync();
});
