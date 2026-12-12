/*
 * Filename: tests/unit/diagnostics.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { Diagnostics } from '../../src/content/diagnostics';

let text: string;
let diag: Diagnostics;

beforeEach(() => {
  document.body.innerHTML = '';
  text = '';
  diag = new Diagnostics(
    document,
    (t) => {
      text = t;
    },
    () => 0,
    (flush) => {
      flush();
    },
  );
});

describe('Diagnostics', () => {
  it('listens only while started, and shows nothing after stop', () => {
    document.dispatchEvent(new MouseEvent('contextmenu'));
    expect(text).toBe('');
    diag.start();
    expect(diag.running).toBe(true);
    document.dispatchEvent(new MouseEvent('contextmenu', { button: 2, buttons: 2 }));
    expect(text).toContain('contextmenu button=2 buttons=2');
    diag.stop();
    expect(diag.running).toBe(false);
    expect(text).toBe('');
    document.dispatchEvent(new MouseEvent('contextmenu'));
    expect(text).toBe('');
  });

  it('records pointer events with their pointer type and buttons', () => {
    diag.start();
    const event = new Event('pointerdown', { bubbles: true });
    Object.assign(event, {
      pointerType: 'pen',
      button: 0,
      buttons: 3,
      pressure: 0.4,
      pointerId: 1,
      isPrimary: true,
    });
    document.dispatchEvent(event);
    expect(text).toContain('pointerdown pen button=0 buttons=3');
  });

  it('shows what the engine decided', () => {
    diag.start();
    diag.note('erase (penOnly, tool pen, buttons 2)');
    expect(text).toContain('-> erase');
  });
});
