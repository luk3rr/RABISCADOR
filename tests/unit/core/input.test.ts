/*
 * Filename: tests/unit/core/input.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it } from 'vitest';
import {
  blocksPage,
  classify,
  hasPenButton,
  isPenLike,
  resolveMode,
  type InputContext,
  type PointerInfo,
} from '../../../src/core/input';

const pen: PointerInfo = { pointerType: 'pen', buttons: 1, width: 1, height: 1 };
const penButton: PointerInfo = { ...pen, buttons: 3 };
const finger: PointerInfo = { pointerType: 'touch', buttons: 1, width: 30, height: 30 };
const mouse: PointerInfo = { pointerType: 'mouse', buttons: 1, width: 1, height: 1 };

const base: InputContext = { mode: 'penAndFinger', tool: 'pen', forcePen: false, paused: false };

describe('resolveMode', () => {
  it('uses explicit modes as they are', () => {
    expect(resolveMode('penOnly', false)).toBe('penOnly');
    expect(resolveMode('penAndFinger', true)).toBe('penAndFinger');
  });
  it('lets auto switch to pen only once a pen was seen on a touch device', () => {
    expect(resolveMode('auto', false)).toBe('penAndFinger');
    expect(resolveMode('auto', true)).toBe('penOnly');
  });
});

describe('pen detection', () => {
  it('sees the barrel button (2) and the eraser end (32)', () => {
    expect(hasPenButton(1)).toBe(false);
    expect(hasPenButton(3)).toBe(true);
    expect(hasPenButton(32)).toBe(true);
    expect(hasPenButton(0)).toBe(false);
  });

  it('treats only a real pen as a pen unless the contingency is on', () => {
    expect(isPenLike(pen, false)).toBe(true);
    expect(isPenLike(finger, false)).toBe(false);
    const thin: PointerInfo = { pointerType: 'touch', buttons: 1, width: 2, height: 2 };
    expect(isPenLike(thin, false)).toBe(false);
    expect(isPenLike(thin, true)).toBe(true);
    expect(isPenLike(finger, true)).toBe(false);
    expect(isPenLike({ ...thin, width: 0, height: 0 }, true)).toBe(false);
    expect(isPenLike(mouse, true)).toBe(false);
  });
});

describe('classify', () => {
  it('lets a finger scroll and a pen draw in pen only mode', () => {
    const context = { ...base, mode: 'penOnly' as const };
    expect(classify(finger, context)).toBe('ignore');
    expect(classify(mouse, context)).toBe('ignore');
    expect(classify(pen, context)).toBe('draw');
  });

  it('lets finger, mouse and pen draw in pen and finger mode', () => {
    expect(classify(finger, base)).toBe('draw');
    expect(classify(mouse, base)).toBe('draw');
    expect(classify(pen, base)).toBe('draw');
  });

  it('erases while the pen button is pressed, whatever the tool', () => {
    expect(classify(penButton, base)).toBe('erase');
    expect(classify(penButton, { ...base, tool: 'rect' })).toBe('erase');
    expect(classify(penButton, { ...base, mode: 'penOnly' })).toBe('erase');
  });

  it('does not treat the mouse right button as the pen button', () => {
    expect(classify({ ...mouse, buttons: 2 }, base)).toBe('draw');
  });

  it('follows the tool for the eraser and the selection', () => {
    expect(classify(pen, { ...base, tool: 'eraser' })).toBe('erase');
    expect(classify(finger, { ...base, tool: 'select' })).toBe('select');
  });

  it('ignores everything while paused (the hand tool)', () => {
    expect(classify(pen, { ...base, paused: true })).toBe('ignore');
    expect(classify(penButton, { ...base, paused: true })).toBe('ignore');
  });

  it('uses the contingency to accept a thin touch as a pen in pen only mode', () => {
    const thin: PointerInfo = { pointerType: 'touch', buttons: 1, width: 3, height: 3 };
    const context: InputContext = { ...base, mode: 'penOnly', forcePen: true };
    expect(classify(thin, context)).toBe('draw');
    expect(classify(finger, context)).toBe('ignore');
  });

  it('blocks the page for every action except ignore', () => {
    expect(blocksPage('ignore')).toBe(false);
    for (const action of ['draw', 'erase', 'select'] as const)
      expect(blocksPage(action)).toBe(true);
  });
});
