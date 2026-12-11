/*
 * Filename: src/core/input.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { Tool } from './types';

/** `auto` starts as `penAndFinger` and switches to `penOnly` once a pen is seen on a touch device. */
export type InputModeSetting = 'auto' | 'penOnly' | 'penAndFinger';
export type InputMode = 'penOnly' | 'penAndFinger';

/** What a pointer should do. `ignore` leaves the event to the page (so a finger can scroll). */
export type InputAction = 'draw' | 'erase' | 'select' | 'ignore';

export interface PointerInfo {
  readonly pointerType: string;
  readonly buttons: number;
  /** Contact size in CSS pixels (0 when the browser does not report it). */
  readonly width: number;
  readonly height: number;
}

export interface InputContext {
  readonly mode: InputMode;
  readonly tool: Tool;
  /** Contingency for browsers that report a stylus as touch: thin contacts count as a pen. */
  readonly forcePen: boolean;
  /** The hand tool: nothing draws, everything scrolls. */
  readonly paused: boolean;
}

/** Largest contact, in CSS pixels, that still counts as a stylus tip in the contingency mode. */
export const THIN_CONTACT_PX = 8;

const BARREL_BUTTON = 2;
const ERASER_BUTTON = 32;

export function resolveMode(setting: InputModeSetting, penSeenOnTouchDevice: boolean): InputMode {
  if (setting === 'auto') return penSeenOnTouchDevice ? 'penOnly' : 'penAndFinger';
  return setting;
}

/** True when the side button of the pen (or its eraser end) is pressed. */
export function hasPenButton(buttons: number): boolean {
  return (buttons & BARREL_BUTTON) !== 0 || (buttons & ERASER_BUTTON) !== 0;
}

export function isPenLike(pointer: PointerInfo, forcePen: boolean): boolean {
  if (pointer.pointerType === 'pen') return true;
  if (!forcePen || pointer.pointerType !== 'touch') return false;
  const { width, height } = pointer;
  return width > 0 && height > 0 && width <= THIN_CONTACT_PX && height <= THIN_CONTACT_PX;
}

/** Decides what a pointer that just touched down should do, per the input rules of design § 2.6. */
export function classify(pointer: PointerInfo, context: InputContext): InputAction {
  if (context.paused) return 'ignore';
  const pen = isPenLike(pointer, context.forcePen);
  if (context.mode === 'penOnly' && !pen) return 'ignore';
  if (pen && hasPenButton(pointer.buttons)) return 'erase';
  if (context.tool === 'eraser') return 'erase';
  if (context.tool === 'select') return 'select';
  return 'draw';
}

/** True when the page must not scroll or click for this action. */
export function blocksPage(action: InputAction): boolean {
  return action !== 'ignore';
}
