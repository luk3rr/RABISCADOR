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

export type Message = ToggleMessage;

/** Narrows an unknown runtime message to a {@link ToggleMessage}. */
export function isToggleMessage(value: unknown): value is ToggleMessage {
  return (
    typeof value === 'object' && value !== null && (value as { type?: unknown }).type === 'toggle'
  );
}
