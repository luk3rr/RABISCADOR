/*
 * Filename: src/background/activate.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { ToggleMessage, ToggleResponse } from '../shared/messages';

/** The browser calls the activation logic needs; injected so it can be tested without a browser. */
export interface ActivationApi {
  /** Sends a toggle message to the content script of a tab. Rejects when no script is listening. */
  sendToggle(tabId: number, message: ToggleMessage): Promise<ToggleResponse | undefined>;
  /** Injects the content script into the tab (only the top frame). */
  inject(tabId: number): Promise<void>;
}

/**
 * Turns Rabiscador on or off in a tab. If the content script is not there yet it is injected
 * first, so the page is untouched until the user asks for it (ADR-1).
 *
 * @returns whether Rabiscador is active in the tab afterwards
 */
export async function toggleInTab(api: ActivationApi, tabId: number): Promise<boolean> {
  const message: ToggleMessage = { type: 'toggle' };
  try {
    const response = await api.sendToggle(tabId, message);
    if (response) return response.active;
  } catch {
    // No content script in this tab yet: fall through and inject it.
  }
  await api.inject(tabId);
  const response = await api.sendToggle(tabId, message);
  return response?.active ?? false;
}
