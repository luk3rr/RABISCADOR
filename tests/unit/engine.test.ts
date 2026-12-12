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
    paintCommitted: vi.fn(),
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

  it('drops freehand points closer than a pixel to the previous one', () => {
    const points: [number, number][] = [[10, 10]];
    for (let i = 1; i <= 200; i++) points.push([10 + i * 0.1, 10]); // 20 px in 0.1 px steps
    stroke(points);
    const item = engine.scene.list()[0];
    const kept = item?.kind === 'freehand' ? item.points.length : 0;
    expect(kept).toBeGreaterThan(10);
    expect(kept).toBeLessThan(40); // ~25 instead of 201
  });

  it('paints a committed permanent item directly, without a full repaint of the layer', () => {
    const paintCommitted = vi.fn();
    const invalidate = vi.fn();
    const renderer = {
      drafts: [],
      invalidate,
      invalidateLive: vi.fn(),
      paintCommitted,
    } as unknown as Renderer;
    engine = new Engine({
      doc: document,
      win: window,
      renderer,
      scene: new Scene(),
      getSettings: () => settings,
      newId: () => 'n1',
      now: () => clock,
      touchCapable: true,
      onChange: vi.fn(),
    });
    stroke([
      [10, 10],
      [60, 60],
    ]);
    expect(paintCommitted).toHaveBeenCalledTimes(1);
    expect(invalidate).not.toHaveBeenCalled();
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

  it('erases from the first point when the button is already down at the first move, leaving no stub', () => {
    stroke([
      [10, 50],
      [100, 50],
    ]);
    engine.pointerDown(sample({ x: 50, y: 52, buttons: 1 }));
    engine.pointerMove(sample({ x: 56, y: 52, buttons: 3 }));
    engine.pointerUp(sample({ x: 56, y: 52, buttons: 0 }));
    expect(engine.scene.size).toBe(0); // the old stroke is erased and no new one was started
  });

  it.each([2, 3, 32, 33])(
    'erases for buttons=%i on press, and the next stroke draws again',
    (buttons) => {
      stroke([
        [10, 50],
        [100, 50],
      ]);
      stroke(
        [
          [50, 50],
          [58, 52],
        ],
        { buttons },
      );
      expect(engine.scene.size).toBe(0);
      stroke([
        [10, 150],
        [100, 150],
      ]); // button released: back to the previous tool, which draws
      expect(engine.scene.size).toBe(1);
    },
  );

  it('reports what it decided to the diagnostics', () => {
    const notes: string[] = [];
    const renderer = {
      drafts: [],
      invalidate: vi.fn(),
      paintCommitted: vi.fn(),
      invalidateLive: vi.fn(),
    } as unknown as Renderer;
    engine = new Engine({
      doc: document,
      win: window,
      renderer,
      scene: new Scene(),
      getSettings: () => settings,
      newId: () => 'x',
      now: () => clock,
      touchCapable: true,
      onChange: vi.fn(),
      onNote: (n) => notes.push(n),
    });
    stroke([[10, 10]], { buttons: 2 });
    expect(notes[0]).toContain('erase');
    expect(notes[0]).toContain('buttons 2');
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

  describe('shape selection (FR-6, FR-8)', () => {
    function drawRect(): string {
      settings = { ...settings, tool: 'rect' };
      stroke([
        [100, 100],
        [200, 160],
      ]);
      return engine.scene.list()[0]?.id ?? '';
    }
    const boxOf = (): { x: number; y: number; w: number; h: number } | undefined => {
      const item = engine.scene.list()[0];
      return item?.kind === 'shape' ? item.box : undefined;
    };

    it('selects a shape right after drawing it', () => {
      const id = drawRect();
      expect(engine.selectedId).toBe(id);
      expect(engine.selected?.id).toBe(id);
    });

    it('does not select temporary ink', () => {
      settings = { ...settings, tool: 'rect', temporary: true };
      stroke([
        [100, 100],
        [200, 160],
      ]);
      expect(engine.selected).toBeNull();
    });

    it('resizes by dragging a handle and undoes it in one step', () => {
      drawRect();
      stroke(
        [
          [200, 160],
          [260, 220],
        ],
        { pointerId: 2 },
      );
      expect(boxOf()).toEqual({ x: 100, y: 100, w: 160, h: 120 });
      expect(engine.scene.size).toBe(1);
      engine.undo();
      expect(boxOf()).toEqual({ x: 100, y: 100, w: 100, h: 60 });
      engine.redo();
      expect(boxOf()).toEqual({ x: 100, y: 100, w: 160, h: 120 });
    });

    it('keeps the proportions with Shift', () => {
      drawRect();
      stroke(
        [
          [200, 160],
          [300, 190],
        ],
        { pointerId: 2, shift: true },
      );
      const box = boxOf();
      expect((box?.w ?? 0) / (box?.h ?? 1)).toBeCloseTo(100 / 60);
    });

    it('moves a shape with the select tool, and selects another by tapping it', () => {
      drawRect();
      settings = { ...settings, tool: 'select' };
      stroke(
        [
          [150, 130],
          [180, 160],
        ],
        { pointerId: 3 },
      );
      expect(boxOf()).toEqual({ x: 130, y: 130, w: 100, h: 60 });
      engine.select(null);
      stroke([[160, 150]], { pointerId: 4 });
      expect(engine.selected).not.toBeNull();
      stroke([[600, 600]], { pointerId: 5 });
      expect(engine.selected).toBeNull();
    });

    it('moves the selected shape by its center grip in any tool, without the Select tool (FR-22)', () => {
      drawRect(); // 100x60 at (100,100), selected, center (150,130); the tool is still the rect tool
      expect(settings.tool).toBe('rect');
      stroke(
        [
          [150, 130],
          [190, 150],
        ],
        { pointerId: 3 },
      );
      expect(boxOf()).toEqual({ x: 140, y: 120, w: 100, h: 60 });
      expect(engine.scene.size).toBe(1);
      engine.undo();
      expect(boxOf()).toEqual({ x: 100, y: 100, w: 100, h: 60 });
    });

    it.each(['pen', 'highlighter', 'ellipse', 'triangle'] as const)(
      'moves by the grip with the %s tool too',
      (tool) => {
        drawRect();
        settings = { ...settings, tool };
        stroke(
          [
            [155, 135],
            [175, 135],
          ],
          { pointerId: 3 },
        );
        expect(boxOf()).toEqual({ x: 120, y: 100, w: 100, h: 60 });
        expect(engine.scene.size).toBe(1);
      },
    );

    it('erases instead of moving when the grip is pressed with the eraser or the pen button (FR-22)', () => {
      drawRect();
      settings = { ...settings, tool: 'eraser' };
      // Dragging from the grip to the outline: the eraser reaches the edge, the shape does not move.
      stroke(
        [
          [150, 130],
          [150, 102],
        ],
        { pointerId: 3 },
      );
      expect(engine.scene.size).toBe(0);
      engine.undo();
      settings = { ...settings, tool: 'rect' };
      engine.select(engine.scene.list()[0]?.id ?? null);
      stroke(
        [
          [150, 130],
          [150, 102],
        ],
        { pointerId: 4, buttons: 2 },
      );
      expect(engine.scene.size).toBe(0);
    });

    it('starts a new stroke when the press is far from the grip, deselecting the shape', () => {
      drawRect();
      settings = { ...settings, tool: 'pen' };
      stroke(
        [
          [400, 400],
          [450, 450],
        ],
        { pointerId: 3 },
      );
      expect(engine.scene.size).toBe(2);
      expect(boxOf()).toEqual({ x: 100, y: 100, w: 100, h: 60 });
    });

    it('keeps a handle reachable on a small shape: the nearer of grip and handle wins', () => {
      settings = { ...settings, tool: 'rect' };
      stroke([
        [100, 100],
        [130, 120],
      ]); // 30x20, center (115,110), handle se at (130,120)
      stroke(
        [
          [130, 120],
          [160, 150],
        ],
        { pointerId: 3 },
      );
      expect(boxOf()).toEqual({ x: 100, y: 100, w: 60, h: 50 }); // resized, not moved
    });

    describe('selection by area (marquee)', () => {
      function drawThings(): void {
        settings = { ...settings, tool: 'rect' };
        stroke([
          [100, 100],
          [160, 140],
        ]); // rect A
        settings = { ...settings, tool: 'pen' };
        stroke([
          [200, 100],
          [230, 130],
          [260, 110],
        ]); // freehand B
        settings = { ...settings, tool: 'rect' };
        stroke([
          [500, 400],
          [560, 440],
        ]); // rect C, far away
        settings = { ...settings, tool: 'select' };
      }

      it('selects every item inside the dragged rectangle, shapes and strokes alike (FR-27)', () => {
        drawThings();
        stroke(
          [
            [80, 80],
            [300, 200],
          ],
          { pointerId: 5 },
        );
        const ids = engine.scene.list().map((i) => i.id);
        expect(engine.groupIds).toEqual([ids[0], ids[1]]);
        expect(engine.hasSelection).toBe(true);
        expect(engine.selected).toBeNull(); // a group has no resize handles
      });

      it('leaves out items that are only partly inside', () => {
        drawThings();
        stroke(
          [
            [80, 80],
            [240, 200],
          ],
          { pointerId: 5 },
        );
        const ids = engine.scene.list().map((i) => i.id);
        expect(engine.selected?.id).toBe(ids[0]); // only the rect; the stroke reaches x=260
        expect(engine.groupIds).toEqual([]);
      });

      it('selects a single shape as usual, with handles', () => {
        drawThings();
        stroke(
          [
            [480, 380],
            [600, 460],
          ],
          { pointerId: 5 },
        );
        expect(engine.groupIds).toEqual([]);
        expect(engine.selected?.id).toBe(engine.scene.list()[2]?.id);
      });

      it('selects nothing, and clears the old selection, for an empty area or a tap', () => {
        drawThings();
        stroke(
          [
            [80, 80],
            [300, 200],
          ],
          { pointerId: 5 },
        );
        stroke(
          [
            [700, 80],
            [760, 120],
          ],
          { pointerId: 6 },
        );
        expect(engine.hasSelection).toBe(false);
        stroke(
          [
            [80, 80],
            [300, 200],
          ],
          { pointerId: 7 },
        );
        stroke([[900, 900]], { pointerId: 8 });
        expect(engine.hasSelection).toBe(false);
      });

      it('ignores temporary ink', () => {
        settings = { ...settings, tool: 'pen', temporary: true };
        stroke([
          [200, 100],
          [230, 130],
        ]);
        settings = { ...settings, tool: 'select' };
        stroke(
          [
            [150, 50],
            [300, 200],
          ],
          { pointerId: 5 },
        );
        expect(engine.hasSelection).toBe(false);
      });

      it('moves the whole group by its grip, as one undo step', () => {
        drawThings();
        stroke(
          [
            [80, 80],
            [300, 200],
          ],
          { pointerId: 5 },
        );
        // The box around the group is x 100..260, y 100..140: center (180, 120).
        stroke(
          [
            [180, 120],
            [230, 180],
          ],
          { pointerId: 6 },
        );
        const [a, b] = engine.scene.list();
        expect(a?.kind === 'shape' && a.box).toEqual({ x: 150, y: 160, w: 60, h: 40 });
        expect(b?.kind === 'freehand' && b.points[0]).toEqual([250, 160]);
        engine.undo();
        const [a2, b2] = engine.scene.list();
        expect(a2?.kind === 'shape' && a2.box).toEqual({ x: 100, y: 100, w: 60, h: 40 });
        expect(b2?.kind === 'freehand' && b2.points[0]).toEqual([200, 100]);
        engine.redo();
        expect(engine.scene.list()[0]?.kind === 'shape').toBe(true);
        expect((engine.scene.list()[0] as { box: { x: number } }).box.x).toBe(150);
      });

      it('moves the group with the Select tool by pressing anywhere inside its box', () => {
        drawThings();
        stroke(
          [
            [80, 80],
            [300, 200],
          ],
          { pointerId: 5 },
        );
        stroke(
          [
            [120, 110],
            [140, 110],
          ],
          { pointerId: 6 },
        );
        const a = engine.scene.list()[0];
        expect(a?.kind === 'shape' && a.box.x).toBe(120);
      });

      it('does not start a move from far away: it makes a new selection instead', () => {
        drawThings();
        stroke(
          [
            [80, 80],
            [300, 200],
          ],
          { pointerId: 5 },
        );
        stroke(
          [
            [480, 380],
            [600, 460],
          ],
          { pointerId: 6 },
        );
        expect(engine.groupIds).toEqual([]);
        expect(engine.selected?.id).toBe(engine.scene.list()[2]?.id);
      });

      it('deletes the whole group as one step and brings it back in order with undo', () => {
        drawThings();
        stroke(
          [
            [80, 80],
            [300, 200],
          ],
          { pointerId: 5 },
        );
        const before = engine.scene.list().map((i) => i.id);
        engine.deleteSelected();
        expect(engine.scene.size).toBe(1);
        expect(engine.hasSelection).toBe(false);
        engine.undo();
        expect(engine.scene.list().map((i) => i.id)).toEqual(before);
      });

      it('restores the group when a move is cancelled', () => {
        drawThings();
        stroke(
          [
            [80, 80],
            [300, 200],
          ],
          { pointerId: 5 },
        );
        engine.pointerDown(sample({ x: 180, y: 120, pointerId: 6 }));
        engine.pointerMove(sample({ x: 260, y: 220, pointerId: 6 }));
        engine.cancel();
        const a = engine.scene.list()[0];
        expect(a?.kind === 'shape' && a.box.x).toBe(100);
      });
    });

    it('treats a tap on the shape as a selection, not a move', () => {
      drawRect();
      engine.select(null);
      settings = { ...settings, tool: 'select' };
      stroke([[150, 130]], { pointerId: 3 });
      expect(engine.selected).not.toBeNull();
      expect(boxOf()).toEqual({ x: 100, y: 100, w: 100, h: 60 });
    });

    it('deselects when a new stroke starts elsewhere', () => {
      drawRect();
      settings = { ...settings, tool: 'pen' };
      stroke(
        [
          [400, 400],
          [450, 450],
        ],
        { pointerId: 2 },
      );
      expect(engine.selected).toBeNull();
    });

    it('deletes the selected shape and brings it back with undo', () => {
      const id = drawRect();
      engine.deleteSelected();
      expect(engine.scene.size).toBe(0);
      expect(engine.selected).toBeNull();
      engine.undo();
      expect(engine.scene.size).toBe(1);
      engine.select(id);
      engine.deleteSelected();
      engine.deleteSelected(); // nothing selected now: no-op
      expect(engine.scene.size).toBe(0);
    });

    it('drops the selection when its shape is erased', () => {
      drawRect();
      engine.clear();
      expect(engine.selected).toBeNull();
    });

    it('restores the shape when a resize is cancelled', () => {
      drawRect();
      engine.pointerDown(sample({ x: 200, y: 160, pointerId: 2 }));
      engine.pointerMove(sample({ x: 300, y: 260, pointerId: 2 }));
      expect(boxOf()?.w).toBe(200);
      engine.cancel();
      expect(boxOf()).toEqual({ x: 100, y: 100, w: 100, h: 60 });
    });

    it('draws the handles on the live layer for the selected shape', () => {
      drawRect();
      const overlay = (engine as unknown as { deps: { renderer: Renderer } }).deps.renderer
        .liveOverlay;
      const ctx = new Proxy({} as CanvasRenderingContext2D, {
        get: () => () => undefined,
        set: () => true,
      });
      expect(() => overlay?.(ctx, () => ({ origin: [0, 0], clip: null }))).not.toThrow();
    });
  });
});
