/*
 * Filename: src/background/main.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { isCaptureMessage, type CaptureResponse } from '../shared/messages';
import { toggleInTab, type ActivationApi } from './activate';
import { captureForTab, type CaptureApi } from './capture';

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

browser.runtime.onMessage.addListener(
  (message: unknown, sender): Promise<CaptureResponse> | undefined => {
    if (!isCaptureMessage(message)) return undefined;
    return captureForTab(captureApi, sender.tab ?? {}, message);
  },
);
