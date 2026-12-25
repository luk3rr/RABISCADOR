/*
 * Filename: src/background/capture.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { CaptureMessage, CaptureResponse } from '../shared/messages';

/** The browser calls the capture needs; injected so it can be tested without a browser. */
export interface CaptureApi {
  /**
   * Captures the tab in front in the window: what is visible, or `rect` of its page even outside
   * the viewport. `activeTab` is enough for both (`tabs.captureTab` would need `<all_urls>`).
   */
  captureVisible(
    windowId: number,
    scale: number | undefined,
    rect: CaptureMessage['rect'],
  ): Promise<string>;
  /** Whether the tab is still the one in front of its window. */
  isActive(tabId: number): Promise<boolean>;
}

/** Captures the tab that sent the message and answers with a PNG data URL or the error. */
export async function captureForTab(
  api: CaptureApi,
  tab: { id?: number | undefined; windowId?: number | undefined },
  message: CaptureMessage,
): Promise<CaptureResponse> {
  const { id, windowId } = tab;
  if (id === undefined || windowId === undefined) return { ok: false, error: 'no tab' };
  // The capture is of whatever tab is in front: never save another tab than the one that asked.
  const moved: CaptureResponse = { ok: false, error: 'the tab is no longer in front' };
  try {
    if (!(await api.isActive(id))) return moved;
    const dataUrl = await api.captureVisible(windowId, message.scale, message.rect);
    return (await api.isActive(id)) ? { ok: true, dataUrl } : moved;
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
