/*
 * Filename: tests/unit/engine.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Scene } from '../../src/core/scene';
import { DEFAULT_SETTINGS, type Settings } from '../../src/core/settings';
import { Engine, type PointerSample } from '../../src/content/engine';
import type { Renderer } from '../../src/content/renderer';

let settings: Settings;
let clock: number;
let engine: Engine;
let ids: number;

function sample(over: Partial<PointerSample> & { x: number; y: number }): PointerSample {
  return {
    pointerId: 1,
    pointerType: 'pen',
    buttons: 1,
    width: 1,
    height: 1,
    isPrimary: true,
    target: document.body,
    ...over,
  };
}

/** Presses, moves along the points and lifts the pointer. */
function stroke(
  points: readonly (readonly [number, number])[],
  over: Partial<PointerSample> = {},
): boolean {
  const [first, ...rest] = points;
  if (!first) return false;
  engine.pointerDown(sample({ x: first[0], y: first[1], ...over }));
  for (const [x, y] of rest) engine.pointerMove(sample({ x, y, ...over }));
  const last = points[points.length - 1] ?? first;
  return engine.pointerUp(sample({ x: last[0], y: last[1], buttons: 0, ...over }));
}

beforeEach(() => {
  settings = DEFAULT_SETTINGS;
  clock = 1000;
  ids = 0;
  document.documentElement.innerHTML = '<head></head><body></body>';
  const renderer = {
    drafts: [],
    invalidate: vi.fn(),
    invalidateLive: vi.fn(),
  } as unknown as Renderer;
  engine = new Engine({
    doc: document,
    win: window,
    renderer,
    scene: new Scene(),
    getSettings: () => settings,
    newId: () => `id${String(++ids)}`,
    now: () => clock,
    touchCapable: true,
    onChange: vi.fn(),
  });
});

describe('Engine', () => {
  it('commits a freehand stroke to the scene and swallows the click', () => {
    expect(
      stroke([
        [10, 10],
        [30, 30],
        [60, 40],
      ]),
    ).toBe(true);
    expect(engine.scene.size).toBe(1);
    expect(engine.scene.list()[0]?.kind).toBe('freehand');
  });

  it('treats a tap that stays under the threshold as no stroke', () => {
    expect(
      stroke([
        [10, 10],
        [11, 11],
      ]),
    ).toBe(false);
    expect(engine.scene.size).toBe(0);
  });

  it('undoes and redoes a stroke', () => {
    stroke([
      [10, 10],
      [50, 50],
    ]);
    engine.undo();
    expect(engine.scene.size).toBe(0);
    engine.redo();
    expect(engine.scene.size).toBe(1);
  });

  it('draws a shape by dragging corner to corner', () => {
    settings = { ...settings, tool: 'rect' };
    stroke([
      [10, 10],
      [110, 60],
    ]);
    const item = engine.scene.list()[0];
    expect(item?.kind).toBe('shape');
    if (item?.kind === 'shape') {
      expect(item.box.w).toBeCloseTo(100);
      expect(item.box.h).toBeCloseTo(50);
    }
  });

  it('ignores a finger in pen-only mode and a pen in neither', () => {
    settings = { ...settings, inputMode: 'penOnly' };
    expect(
      stroke(
        [
          [10, 10],
          [80, 80],
        ],
        { pointerType: 'touch' },
      ),
    ).toBe(false);
    expect(engine.scene.size).toBe(0);
    expect(
      stroke([
        [10, 10],
        [80, 80],
      ]),
    ).toBe(true);
    expect(engine.scene.size).toBe(1);
  });

  it('lets a finger draw in pen-and-finger mode', () => {
    settings = { ...settings, inputMode: 'penAndFinger' };
    stroke(
      [
        [10, 10],
        [80, 80],
      ],
      { pointerType: 'touch' },
    );
    expect(engine.scene.size).toBe(1);
  });

  it('in auto mode, a finger draws until a pen is seen on a touch device', () => {
    stroke(
      [
        [10, 10],
        [80, 80],
      ],
      { pointerType: 'touch' },
    );
    expect(engine.scene.size).toBe(1);
    engine.pointerDown(sample({ x: 5, y: 5 }));
    engine.pointerUp(sample({ x: 5, y: 5, buttons: 0 }));
    expect(engine.penSeen).toBe(true);
    expect(engine.mode).toBe('penOnly');
    stroke(
      [
        [10, 100],
        [80, 150],
      ],
      { pointerType: 'touch', pointerId: 2 },
    );
    expect(engine.scene.size).toBe(1);
  });

  it('erases the whole stroke while the pen button is held', () => {
    stroke([
      [10, 50],
      [100, 50],
    ]);
    expect(engine.scene.size).toBe(1);
    stroke(
      [
        [50, 50],
        [60, 52],
      ],
      { buttons: 2 },
    );
    expect(engine.scene.size).toBe(0);
    engine.undo();
    expect(engine.scene.size).toBe(1);
  });

  it('switches to the eraser when the button is pressed mid-stroke', () => {
    stroke([
      [10, 50],
      [100, 50],
    ]);
    engine.pointerDown(sample({ x: 10, y: 200 }));
    engine.pointerMove(sample({ x: 40, y: 200 }));
    engine.pointerMove(sample({ x: 50, y: 52, buttons: 33 }));
    engine.pointerUp(sample({ x: 50, y: 52, buttons: 0 }));
    expect(engine.scene.list().map((i) => i.id)).toHaveLength(1);
    expect(engine.scene.list()[0]?.kind).toBe('freehand');
  });

  it('erases with the eraser tool using a mouse', () => {
    stroke([
      [10, 50],
      [100, 50],
    ]);
    settings = { ...settings, tool: 'eraser', inputMode: 'penAndFinger' };
    stroke([[50, 52]], { pointerType: 'mouse' });
    expect(engine.scene.size).toBe(0);
  });

  it('keeps temporary ink out of the history and gives it an expiry', () => {
    settings = { ...settings, temporary: true, seconds: 3 };
    stroke([
      [10, 10],
      [80, 80],
    ]);
    const item = engine.scene.list()[0];
    expect(item?.expiresAt).toBe(4000);
    engine.undo();
    expect(engine.scene.size).toBe(1);
  });

  it('cancels the stroke when a second pointer lands', () => {
    engine.pointerDown(sample({ x: 10, y: 10 }));
    engine.pointerMove(sample({ x: 50, y: 50 }));
    engine.pointerDown(sample({ x: 90, y: 90, pointerId: 2, pointerType: 'touch' }));
    expect(engine.engaged).toBe(false);
    engine.pointerUp(sample({ x: 50, y: 50, buttons: 0 }));
    expect(engine.scene.size).toBe(0);
  });

  it('does nothing while paused', () => {
    engine.paused = true;
    expect(
      stroke([
        [10, 10],
        [80, 80],
      ]),
    ).toBe(false);
    expect(engine.scene.size).toBe(0);
  });

  it('counts a thin touch as a pen when forcePen is on', () => {
    settings = { ...settings, forcePen: true, inputMode: 'penOnly' };
    stroke(
      [
        [10, 10],
        [80, 80],
      ],
      { pointerType: 'touch', width: 2, height: 2 },
    );
    expect(engine.scene.size).toBe(1);
  });

  it('clear removes everything and can be undone', () => {
    stroke([
      [10, 10],
      [80, 80],
    ]);
    engine.clear();
    expect(engine.scene.size).toBe(0);
    engine.undo();
    expect(engine.scene.size).toBe(1);
  });
});
