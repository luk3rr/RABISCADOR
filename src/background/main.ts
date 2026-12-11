/*
 * Filename: src/background/main.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { toggleInTab, type ActivationApi } from './activate';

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
