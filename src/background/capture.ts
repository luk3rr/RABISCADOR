/*
 * Filename: src/background/capture.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { CaptureMessage, CaptureResponse } from '../shared/messages';

/** The browser calls the capture needs; injected so it can be tested without a browser. */
export interface CaptureApi {
  /** Captures what is visible in the window of the tab. */
  captureVisible(windowId: number, scale: number | undefined): Promise<string>;
  /** Captures `rect` of the page of the tab, even outside the viewport. */
  captureRect(
    tabId: number,
    rect: { x: number; y: number; w: number; h: number },
    scale: number | undefined,
  ): Promise<string>;
}

/** Captures the tab that sent the message and answers with a PNG data URL or the error. */
export async function captureForTab(
  api: CaptureApi,
  tab: { id?: number | undefined; windowId?: number | undefined },
  message: CaptureMessage,
): Promise<CaptureResponse> {
  try {
    if (message.rect) {
      if (tab.id === undefined) return { ok: false, error: 'no tab' };
      return { ok: true, dataUrl: await api.captureRect(tab.id, message.rect, message.scale) };
    }
    if (tab.windowId === undefined) return { ok: false, error: 'no window' };
    return { ok: true, dataUrl: await api.captureVisible(tab.windowId, message.scale) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
