/*
 * Filename: src/shared/messages.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** Messages exchanged between the background page and the content script (see design.md § 2.8). */

export interface ToggleMessage {
  readonly type: 'toggle';
}

export interface ToggleResponse {
  readonly active: boolean;
}

/** Asks the background to capture the tab: its visible area, or `rect` of the page (CSS pixels). */
export interface CaptureMessage {
  readonly type: 'capture';
  readonly rect?: {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
  };
  readonly scale?: number;
}

export type CaptureResponse =
  { readonly ok: true; readonly dataUrl: string } | { readonly ok: false; readonly error: string };

/** Sent by the small `restore.js` script when the page has saved drawings to show. */
export interface RestoreMessage {
  readonly type: 'restore';
}

/** Sent by the background to the content script: show the saved drawings, without the bar. */
export interface ShowRestoredMessage {
  readonly type: 'show-restored';
}

export type Message = ToggleMessage | CaptureMessage | RestoreMessage | ShowRestoredMessage;

export function isShowRestoredMessage(value: unknown): value is ShowRestoredMessage {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { type?: unknown }).type === 'show-restored'
  );
}

export function isRestoreMessage(value: unknown): value is RestoreMessage {
  return (
    typeof value === 'object' && value !== null && (value as { type?: unknown }).type === 'restore'
  );
}

/** Narrows an unknown runtime message to a {@link CaptureMessage}. */
export function isCaptureMessage(value: unknown): value is CaptureMessage {
  return (
    typeof value === 'object' && value !== null && (value as { type?: unknown }).type === 'capture'
  );
}

/** Narrows an unknown runtime message to a {@link ToggleMessage}. */
export function isToggleMessage(value: unknown): value is ToggleMessage {
  return (
    typeof value === 'object' && value !== null && (value as { type?: unknown }).type === 'toggle'
  );
}
