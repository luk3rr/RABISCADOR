/*
 * Filename: src/background/main.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import {
  isActiveChangedMessage,
  isCaptureMessage,
  isPlatformMessage,
  isRestoreMessage,
  type CaptureResponse,
  type PlatformResponse,
} from '../shared/messages';
import { onTabClosed, onTabLoaded, recordActive, type KeepOnApi } from './keep-on';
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

// Keep Rabiscador on after a reload: the sites where it is on live in session storage (memory
// only, gone when the browser closes), keyed by tab.
const SESSION_KEY = 'activeTabs';
const readTabs = async (): Promise<Record<string, string>> => {
  const stored = await browser.storage.session.get(SESSION_KEY);
  return (stored[SESSION_KEY] as Record<string, string> | undefined) ?? {};
};
const keepOnApi: KeepOnApi = {
  getOrigin: async (tabId) => (await readTabs())[String(tabId)],
  setOrigin: async (tabId, origin) => {
    await browser.storage.session.set({
      [SESSION_KEY]: { ...(await readTabs()), [tabId]: origin },
    });
  },
  removeOrigin: async (tabId) => {
    const tabs = await readTabs();
    if (!(String(tabId) in tabs)) return;
    const rest = Object.fromEntries(Object.entries(tabs).filter(([key]) => key !== String(tabId)));
    await browser.storage.session.set({ [SESSION_KEY]: rest });
  },
  hasHostPermission: () => browser.permissions.contains({ origins: ['<all_urls>'] }),
  activate: async (tabId) => {
    await browser.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    await browser.tabs.sendMessage(tabId, { type: 'activate' });
  },
};

// The all-sites permission is asked once, from the first press of the toolbar button (a request
// must come straight from a user action, so the flag is read ahead of time, not at the click).
const PERMISSION_ASKED_KEY = 'keepOnAsked';
let permissionAsked = true; // until the stored value arrives, never ask
void browser.storage.local.get(PERMISSION_ASKED_KEY).then((stored) => {
  permissionAsked = stored[PERMISSION_ASKED_KEY] === true;
});

browser.action.onClicked.addListener((tab) => {
  if (tab.id === undefined) return;
  if (!permissionAsked) {
    permissionAsked = true;
    const request = browser.permissions.request({ origins: ['<all_urls>'] });
    void browser.storage.local.set({ [PERMISSION_ASKED_KEY]: true });
    void request.catch(() => false);
  }
  void toggleInTab(api, tab.id);
});

browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete')
    void onTabLoaded(keepOnApi, tabId, tab.url).catch(() => undefined);
});
browser.tabs.onRemoved.addListener((tabId) => {
  void onTabClosed(keepOnApi, tabId).catch(() => undefined);
});

const captureApi: CaptureApi = {
  captureVisible: (windowId, scale, rect) =>
    browser.tabs.captureVisibleTab(windowId, {
      format: 'png',
      ...(rect ? { rect: { x: rect.x, y: rect.y, width: rect.w, height: rect.h } } : {}),
      ...(scale ? { scale } : {}),
    }),
  isActive: async (tabId) => (await browser.tabs.get(tabId)).active,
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
  (message: unknown, sender): Promise<CaptureResponse | PlatformResponse | boolean> | undefined => {
    if (isPlatformMessage(message)) {
      return browser.runtime.getPlatformInfo().then(({ os }) => ({ android: os === 'android' }));
    }
    if (isCaptureMessage(message)) return captureForTab(captureApi, sender.tab ?? {}, message);
    if (isActiveChangedMessage(message) && sender.tab?.id !== undefined) {
      void recordActive(keepOnApi, sender.tab.id, sender.tab.url, message.active).catch(
        () => undefined,
      );
      return undefined;
    }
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
