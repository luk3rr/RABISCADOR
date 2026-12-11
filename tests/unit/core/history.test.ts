/*
 * Filename: tests/unit/core/history.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it } from 'vitest';
import { findErasable } from '../../../src/core/eraser';
import { History } from '../../../src/core/history';
import { Scene } from '../../../src/core/scene';
import { freehand, shape } from './helpers';

const ids = (scene: Scene): string[] => scene.list().map((i) => i.id);

describe('History', () => {
  it('undoes and redoes add, remove, update and clear', () => {
    const scene = new Scene();
    const history = new History(scene);
    const a = freehand('a', [
      [0, 0],
      [5, 5],
    ]);
    const b = shape('b', 'rect', { x: 0, y: 0, w: 10, h: 10 });
    history.run({ type: 'add', item: a });
    history.run({ type: 'add', item: b });
    const b2 = shape('b', 'rect', { x: 0, y: 0, w: 30, h: 30 });
    history.run({ type: 'update', before: b, after: b2 });
    expect(scene.get('b')).toBe(b2);
    history.undo();
    expect(scene.get('b')).toBe(b);
    history.redo();
    expect(scene.get('b')).toBe(b2);

    history.run({ type: 'remove', item: a, position: 0 });
    expect(ids(scene)).toEqual(['b']);
    history.undo();
    expect(ids(scene)).toEqual(['a', 'b']);

    history.run({ type: 'clear', items: [...scene.list()] });
    expect(scene.size).toBe(0);
    history.undo();
    expect(ids(scene)).toEqual(['a', 'b']);
    history.redo();
    expect(scene.size).toBe(0);
  });

  it('reports availability and drops the redo stack on a new command', () => {
    const scene = new Scene();
    const history = new History(scene);
    expect(history.canUndo).toBe(false);
    expect(history.undo()).toBe(false);
    expect(history.redo()).toBe(false);
    history.run({ type: 'add', item: freehand('a', [[0, 0]]) });
    history.undo();
    expect(history.canRedo).toBe(true);
    history.run({ type: 'add', item: freehand('b', [[0, 0]]) });
    expect(history.canRedo).toBe(false);
    expect(history.canUndo).toBe(true);
    history.reset();
    expect(history.canUndo).toBe(false);
  });

  it('keeps only the most recent commands up to its limit', () => {
    const scene = new Scene();
    const history = new History(scene, 2);
    for (const id of ['a', 'b', 'c']) history.run({ type: 'add', item: freehand(id, [[0, 0]]) });
    expect(history.undo()).toBe(true);
    expect(history.undo()).toBe(true);
    expect(history.undo()).toBe(false);
    expect(ids(scene)).toEqual(['a']);
  });
});

describe('findErasable', () => {
  it('finds a stroke near the point and ignores far ones', () => {
    const scene = new Scene();
    scene.add(
      freehand('line', [
        [0, 0],
        [100, 0],
      ]),
    );
    expect(findErasable(scene, 'page', [50, 10], 16)?.id).toBe('line');
    expect(findErasable(scene, 'page', [50, 40], 16)).toBeUndefined();
    expect(findErasable(scene, 'other', [50, 0], 16)).toBeUndefined();
  });

  it('takes the topmost of overlapping items and sees only the outline of a shape', () => {
    const scene = new Scene();
    scene.add(shape('big', 'rect', { x: 0, y: 0, w: 200, h: 200 }));
    scene.add(
      freehand('top', [
        [0, 0],
        [200, 200],
      ]),
    );
    expect(findErasable(scene, 'page', [100, 100], 8)?.id).toBe('top');
    scene.remove('top');
    expect(findErasable(scene, 'page', [100, 100], 8)).toBeUndefined();
    expect(findErasable(scene, 'page', [0, 100], 8)?.id).toBe('big');
  });
});
