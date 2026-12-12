/*
 * Filename: tests/unit/renderer.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Scene } from '../../src/core/scene';
import type { FreehandItem, Item } from '../../src/core/types';
import { Renderer } from '../../src/content/renderer';

const calls: string[] = [];
let queue: (() => void)[] = [];

/** Runs the paints requested so far, once (an animation asking for another frame waits). */
function flush(): void {
  const run = queue;
  queue = [];
  for (const cb of run) cb();
}

/** A recording 2D context: counts what the renderer asks for without a real canvas. */
function fakeContext(): CanvasRenderingContext2D {
  return new Proxy({} as CanvasRenderingContext2D, {
    get: (_target, name: string) => () => {
      calls.push(name);
    },
    set: () => true,
  });
}

function stroke(id: string, x: number, y: number, extra: Partial<FreehandItem> = {}): Item {
  const points = Array.from({ length: 50 }, (_, i): [number, number] => [x + i, y + (i % 7)]);
  return {
    id,
    kind: 'freehand',
    anchor: { kind: 'page' },
    style: { color: '#000000', width: 3, alpha: 1, glow: 0 },
    points,
    ...extra,
  };
}

beforeEach(() => {
  calls.length = 0;
  queue = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() =>
    fakeContext()) as never);
});
afterEach(() => {
  vi.restoreAllMocks();
});

function make(scene: Scene, now = (): number => 1000): Renderer {
  return new Renderer(document, window, scene, now, (cb) => {
    queue.push(cb);
  });
}

describe('Renderer', () => {
  it('mounts and unmounts two canvases', () => {
    const renderer = make(new Scene());
    renderer.mount();
    expect(document.querySelectorAll('canvas')).toHaveLength(2);
    renderer.unmount();
    expect(document.querySelectorAll('canvas')).toHaveLength(0);
  });

  it('sizes the canvases from innerWidth/innerHeight, never from 100vw/100vh', () => {
    // Firefox for Android with the toolbar visible: innerHeight is smaller than 100vh.
    const win = window as { innerWidth: number; innerHeight: number; devicePixelRatio: number };
    const saved = [win.innerWidth, win.innerHeight, win.devicePixelRatio] as const;
    win.innerWidth = 1280;
    win.innerHeight = 624;
    win.devicePixelRatio = 2;
    try {
      const renderer = make(new Scene());
      renderer.mount();
      for (const canvas of [renderer.fixed, renderer.live]) {
        expect(canvas.style.getPropertyValue('width')).toBe('1280px');
        expect(canvas.style.getPropertyValue('height')).toBe('624px');
        expect(canvas.width).toBe(2560);
        expect(canvas.height).toBe(1248);
      }
      // The toolbar slides away: no window resize is needed for the canvas to follow.
      win.innerHeight = 744;
      renderer.sync();
      expect(renderer.fixed.style.getPropertyValue('height')).toBe('744px');
      expect(renderer.fixed.height).toBe(1488);
      renderer.unmount();
    } finally {
      [win.innerWidth, win.innerHeight, win.devicePixelRatio] = saved;
    }
  });

  it('paints only the items that are in view', () => {
    const scene = new Scene();
    scene.add(stroke('in', 10, 10));
    scene.add(stroke('out', 10, 50_000));
    const renderer = make(scene);
    renderer.mount();
    flush();
    calls.length = 0;
    renderer.invalidate();
    flush();
    expect(calls.filter((c) => c === 'stroke')).toHaveLength(1);
  });

  it('drops expired temporary items and reports it', () => {
    const scene = new Scene();
    scene.add(stroke('gone', 10, 10, { expiresAt: 500 }));
    scene.add(stroke('fading', 20, 20, { expiresAt: 100_000 }));
    const renderer = make(scene);
    const onExpired = vi.fn();
    renderer.onExpired = onExpired;
    renderer.mount();
    renderer.invalidate();
    flush();
    expect(scene.list().map((i) => i.id)).toEqual(['fading']);
    expect(onExpired).toHaveBeenCalled();
  });

  it('paints a frame with 2000 strokes in under 16 ms at the 95th percentile', () => {
    const scene = new Scene();
    for (let i = 0; i < 2000; i++) scene.add(stroke(`s${String(i)}`, (i % 40) * 30, i * 25));
    const renderer = make(scene);
    renderer.mount();
    const times: number[] = [];
    for (let i = 0; i < 60; i++) {
      const start = performance.now();
      renderer.invalidate();
      flush();
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const p95 = times[Math.floor(times.length * 0.95)] ?? Infinity;
    expect(p95).toBeLessThan(16);
  });

  it('paints only the new points of a stroke in progress, and the whole path when it cannot (FR-28)', () => {
    const renderer = make(new Scene());
    renderer.mount();
    flush();
    const points: [number, number][] = [
      [10, 10],
      [20, 20],
    ];
    const draft = (): Item => ({
      id: 'draft',
      kind: 'freehand',
      anchor: { kind: 'page' },
      style: { color: '#000000', width: 3, alpha: 1, glow: 0 },
      points,
    });
    renderer.drafts = [draft()];
    renderer.invalidateLive();
    flush(); // first paint: whole
    expect(calls).toContain('clearRect');
    calls.length = 0;
    points.push([30, 30], [40, 40]);
    renderer.drafts = [draft()];
    renderer.invalidateLive();
    flush();
    expect(calls).not.toContain('clearRect'); // the layer was kept, only the tail was added
    expect(calls.filter((c) => c === 'lineTo')).toHaveLength(2); // from the last painted point
    calls.length = 0;
    // A translucent stroke would darken where segments overlap: painted whole every time.
    const soft = (): Item => ({
      ...draft(),
      style: { color: '#000000', width: 3, alpha: 0.4, glow: 0 },
    });
    renderer.drafts = [soft()];
    renderer.invalidateLive();
    flush();
    points.push([50, 50]);
    calls.length = 0;
    renderer.drafts = [soft()];
    renderer.invalidateLive();
    flush();
    expect(calls).toContain('clearRect');
  });

  it('adds a committed item by painting only that item, unless a full repaint is already due', () => {
    const scene = new Scene();
    const renderer = make(scene);
    renderer.mount();
    flush();
    calls.length = 0;
    const item = stroke('a', 10, 10);
    scene.add(item);
    renderer.paintCommitted(item);
    expect(calls).not.toContain('clearRect');
    expect(calls).toContain('stroke');
    renderer.invalidate(); // now a full repaint is due: the item is not painted twice
    calls.length = 0;
    renderer.paintCommitted(item);
    expect(calls).not.toContain('stroke');
    flush();
    expect(calls).toContain('clearRect');
  });
});
