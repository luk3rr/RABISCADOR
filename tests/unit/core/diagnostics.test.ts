/*
 * Filename: tests/unit/core/diagnostics.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it } from 'vitest';
import { DiagLog, formatDiagEvent } from '../../../src/core/diagnostics';

describe('formatDiagEvent', () => {
  it('writes the pen fields compactly', () => {
    const line = formatDiagEvent({
      at: 1234.4,
      type: 'pointerdown',
      pointerType: 'pen',
      button: 0,
      buttons: 3,
      pressure: 0.5,
      pointerId: 7,
      isPrimary: false,
      note: 'erase',
    });
    expect(line).toBe('  1234 pointerdown pen button=0 buttons=3 p=0.50 #7 secondary -> erase');
  });
});

describe('DiagLog', () => {
  it('folds a run of moves with the same pointer type and buttons into one counted line', () => {
    const log = new DiagLog();
    for (let i = 0; i < 5; i++) {
      log.add({ at: i, type: 'pointermove', pointerType: 'pen', buttons: 0 });
    }
    expect(log.text().split('\n')).toHaveLength(1);
    expect(log.text()).toContain('(x5)');
  });

  it('starts a new line when the buttons change, so a button press is visible', () => {
    const log = new DiagLog();
    log.add({ at: 0, type: 'pointermove', pointerType: 'pen', buttons: 0 });
    log.add({ at: 1, type: 'pointermove', pointerType: 'pen', buttons: 2 });
    expect(log.text().split('\n')).toHaveLength(2);
  });

  it('keeps only the last lines', () => {
    const log = new DiagLog(3);
    for (let i = 0; i < 6; i++) log.add({ at: i, type: `e${String(i)}` });
    const lines = log.text().split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[2]).toContain('e5');
  });

  it('clears', () => {
    const log = new DiagLog();
    log.add({ at: 0, type: 'x' });
    log.clear();
    expect(log.text()).toBe('');
  });
});
