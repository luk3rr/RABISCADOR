/*
 * Filename: src/content/engine.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { findErasable } from '../core/eraser';
import type { Command } from '../core/history';
import { History } from '../core/history';
import { classify, hasPenButton, isPenLike, resolveMode, type InputMode } from '../core/input';
import {
  centerOf,
  handlePositions,
  hitCenter,
  hitHandle,
  inflateRect,
  pointInRect,
  rectContains,
  rectFromPoints,
  unionRects,
  type Handle,
} from '../core/geometry';
import { itemExtent, moveShape, pickShape, resizeShape, translateItem } from '../core/selection';
import type { Scene } from '../core/scene';
import { styleGroup, type Settings } from '../core/settings';
import {
  anchorFromKey,
  type Anchor,
  type Item,
  type Rect,
  type Point,
  type ShapeKind,
  type Style,
  type ShapeItem,
} from '../core/types';
import { drawGroup, drawMarquee, drawSelection } from './handles';
import { anchorForElement, findScrollContainer, frameOf, toLocal } from './anchor';
import type { Renderer } from './renderer';

/** One pointer observation, already in viewport coordinates, independent of the DOM event. */
export interface PointerSample {
  readonly x: number;
  readonly y: number;
  readonly pointerId: number;
  readonly pointerType: string;
  readonly buttons: number;
  readonly width: number;
  readonly height: number;
  readonly isPrimary: boolean;
  /** Shift held (keeps the proportions of a resized shape). */
  readonly shift?: boolean;
  /** The element under the pointer, used to find the scroll box to anchor to. */
  readonly target: Element | null;
  /** When the pointer is inside a same-origin iframe, the iframe element (the anchor). */
  readonly frameElement?: Element | null;
  /** Intermediate positions (coalesced events) since the last sample, oldest first. */
  readonly trail?: readonly (readonly [number, number])[];
}

export interface EngineDeps {
  readonly doc: Document;
  readonly win: Window;
  readonly renderer: Renderer;
  readonly scene: Scene;
  readonly getSettings: () => Settings;
  readonly newId: () => string;
  readonly now: () => number;
  /** True on devices with a touch screen, where seeing a pen switches `auto` to pen only. */
  readonly touchCapable: boolean;
  readonly onChange: () => void;
  /** Pen diagnostics: told what the engine decided for each press. */
  readonly onNote?: (note: string) => void;
  /** Called after the committed items changed (add, remove, edit, undo, redo, clear). */
  readonly onSceneChange?: () => void;
}

type ActiveAction = 'draw' | 'erase' | 'move' | 'resize' | 'marquee';

interface Active {
  readonly pointerId: number;
  readonly pen: boolean;
  readonly start: readonly [number, number];
  readonly anchor: Anchor;
  action: ActiveAction;
  moved: boolean;
  draftKind: 'freehand' | ShapeKind | null;
  points: Point[];
  startLocal: Point | null;
  style: Style | null;
  /** For move and resize: the shape as it was, the handle dragged and where the grab started. */
  edit?: { readonly original: ShapeItem; readonly handle: Handle | null; readonly grab: Point };
  /** For moving a group of selected items: how they were, and where the press was (viewport). */
  group?: { readonly originals: readonly Item[]; readonly start: readonly [number, number] };
  /** For the selection rectangle: the pointer position now (viewport). */
  marqueeEnd?: readonly [number, number];
}

/** Pixels the pointer must travel before a touch becomes a stroke (so taps still click). */
export const MOVE_THRESHOLD_PX = 4;
export const ERASER_RADIUS_PX = 16;
/** A freehand point closer than this to the previous one is dropped. */
export const MIN_POINT_DISTANCE_PX = 0.8;
/** How close a press must be to a handle to grab it (generous, for fingers). */
export const HANDLE_HIT_PX = 22;
/** How close a press must be to the center grip of the selected shape to move it. */
export const GRIP_HIT_PX = 24;
/** How far outside a shape's box a tap still selects it. */
export const SELECT_TOLERANCE_PX = 8;

/**
 * The drawing controller: turns pointer samples into strokes, shapes and erasures on the scene,
 * following the input rules of core/input. It never touches DOM events itself (pointer.ts does).
 */
export class Engine {
  readonly scene: Scene;
  readonly history: History;
  paused = false;
  penSeen = false;
  /** The shape whose handles are shown, if any. */
  selectedId: string | null = null;
  /** Several selected items (from the selection rectangle), moved or deleted together. */
  groupIds: readonly string[] = [];
  private penSeenOnTouchDevice = false;
  private active: Active | null = null;

  constructor(private readonly deps: EngineDeps) {
    this.scene = deps.scene;
    this.history = new History(this.scene);
    deps.renderer.liveOverlay = (ctx, frameFor) => {
      let drew = false;
      const shape = this.selected;
      const frame = shape ? frameFor(shape.anchor) : null;
      if (shape && frame) {
        drawSelection(ctx, frame, shape.box);
        drew = true;
      }
      const group = this.groupViewportBounds();
      if (group) {
        drawGroup(ctx, group.rects, group.union);
        drew = true;
      }
      const active = this.active;
      if (active?.action === 'marquee' && active.moved && active.marqueeEnd) {
        drawMarquee(ctx, active.start, active.marqueeEnd);
        drew = true;
      }
      return drew;
    };
  }

  /** The selected shape, or null when nothing (or no longer anything) is selected. */
  get selected(): ShapeItem | null {
    const item = this.selectedId === null ? undefined : this.scene.get(this.selectedId);
    return item?.kind === 'shape' ? item : null;
  }

  /** Something is selected (one shape or a group), so the delete button applies. */
  get hasSelection(): boolean {
    return this.selected !== null || this.groupItems().length > 0;
  }

  private groupItems(): Item[] {
    return this.groupIds.flatMap((id) => {
      const item = this.scene.get(id);
      return item ? [item] : [];
    });
  }

  /** The viewport boxes of the grouped items and the box around all of them. */
  private groupViewportBounds(): { rects: Rect[]; union: Rect } | null {
    const rects: Rect[] = [];
    for (const item of this.groupItems()) {
      const frame = frameOf(this.deps.win, this.deps.doc, item.anchor);
      if (!frame) continue;
      const e = itemExtent(item);
      rects.push({ x: e.x + frame.origin[0], y: e.y + frame.origin[1], w: e.w, h: e.h });
    }
    const union = unionRects(rects);
    return union ? { rects, union } : null;
  }

  /** Selects several items at once; a single shape gets its handles as usual. */
  selectGroup(ids: readonly string[]): void {
    const only = ids.length === 1 ? this.scene.get(ids[0] ?? '') : undefined;
    if (only?.kind === 'shape') {
      this.select(only.id);
      return;
    }
    this.selectedId = null;
    this.groupIds = ids;
    this.deps.renderer.invalidateLive();
    this.deps.onChange();
  }

  select(id: string | null): void {
    if (this.selectedId === id && this.groupIds.length === 0) return;
    this.groupIds = [];
    this.selectedId = id;
    this.deps.renderer.invalidateLive();
    this.deps.onChange();
  }

  /** Deletes the selected shape, or every item of the selected group, as one undoable step. */
  deleteSelected(): void {
    const items = this.selected ? [this.selected] : this.groupItems();
    if (items.length === 0) return;
    const order = this.scene.list();
    // Highest position first, so that each stored position is still right when it is undone.
    const commands: Command[] = items
      .map((item) => ({ item, position: order.indexOf(item) }))
      .sort((a, b) => b.position - a.position)
      .map(({ item, position }) => ({ type: 'remove', item, position }));
    this.history.run(
      commands.length === 1 && commands[0] ? commands[0] : { type: 'batch', commands },
    );
    this.selectedId = null;
    this.groupIds = [];
    this.changed();
  }

  /** A pointer is down and being used to draw or erase (even before it moved). */
  get engaged(): boolean {
    return this.active !== null;
  }

  get stroking(): boolean {
    return this.active?.moved === true;
  }

  get mode(): InputMode {
    return resolveMode(this.deps.getSettings().inputMode, this.penSeenOnTouchDevice);
  }

  /** Returns true when the page must not scroll or select for this sample. */
  pointerDown(sample: PointerSample): boolean {
    if (this.active) {
      // A second pointer (a pinch, a palm) cancels the stroke in progress.
      if (this.active.pointerId !== sample.pointerId) {
        this.deps.onNote?.('second pointer: stroke cancelled');
        this.cancel();
      }
      return false;
    }
    if (!sample.isPrimary) {
      this.deps.onNote?.('ignored: not the primary pointer');
      return false;
    }
    const settings = this.deps.getSettings();
    if (sample.pointerType === 'pen' && !this.penSeen) {
      this.penSeen = true;
      this.penSeenOnTouchDevice = this.deps.touchCapable;
      this.deps.onChange();
    }
    const action = classify(sample, {
      mode: this.mode,
      tool: settings.tool,
      forcePen: settings.forcePen,
      paused: this.paused,
    });
    this.deps.onNote?.(
      `${action} (${this.mode}, tool ${settings.tool}, buttons ${String(sample.buttons)})`,
    );
    if (action === 'ignore') return false;
    if (action !== 'erase' && this.beginEdit(sample, action === 'select')) return true;
    if (action === 'select') {
      this.select(null);
      this.active = {
        pointerId: sample.pointerId,
        pen: isPenLike(sample, settings.forcePen),
        start: [sample.x, sample.y],
        anchor: { kind: 'page' },
        action: 'marquee',
        moved: false,
        draftKind: null,
        points: [],
        startLocal: null,
        style: null,
      };
      return true;
    }
    if (action === 'draw') this.select(null);

    const container = sample.frameElement ? sample.frameElement : this.findContainer(sample.target);
    this.active = {
      pointerId: sample.pointerId,
      pen: isPenLike(sample, settings.forcePen),
      start: [sample.x, sample.y],
      anchor: anchorForElement(this.deps.win, container),
      action,
      moved: false,
      draftKind: null,
      points: [],
      startLocal: null,
      style: null,
    };
    if (action === 'erase') {
      this.active.moved = true;
      this.eraseAt(sample.x, sample.y);
      return true;
    }
    return false;
  }

  pointerMove(sample: PointerSample): boolean {
    const active = this.active;
    if (active?.pointerId !== sample.pointerId) return false;
    const positions: readonly (readonly [number, number])[] =
      sample.trail && sample.trail.length > 0 ? sample.trail : [[sample.x, sample.y]];

    if (active.action === 'marquee') return this.marqueeMove(active, sample);
    if (active.group) return this.groupMove(active, sample);
    if (active.edit) return this.editMove(active, sample);
    if (!active.moved) {
      if (Math.hypot(sample.x - active.start[0], sample.y - active.start[1]) < MOVE_THRESHOLD_PX) {
        return false;
      }
      active.moved = true;
      // The pen button already down when the stroke starts moving erases from the first
      // point, without leaving a stub of ink behind.
      if (active.action === 'draw' && active.pen && hasPenButton(sample.buttons)) {
        active.action = 'erase';
      } else if (active.action === 'draw') this.beginDraft(active);
    }
    // The pen button pressed mid-stroke switches to the eraser (FR-7).
    if (active.action === 'draw' && active.pen && hasPenButton(sample.buttons)) {
      this.commitDraft();
      active.action = 'erase';
    }
    if (active.action === 'erase') {
      for (const [x, y] of positions) this.eraseAt(x, y);
      return true;
    }
    this.extendDraft(active, positions);
    return true;
  }

  /** Ends the stroke of this pointer. Returns true when a stroke or erasure happened (swallow the click). */
  pointerUp(sample: PointerSample): boolean {
    const active = this.active;
    if (active?.pointerId !== sample.pointerId) return false;
    const happened = active.moved;
    if (active.action === 'marquee') this.finishMarquee(active);
    else if (active.group) this.commitGroupMove(active);
    else if (active.edit) this.commitEdit(active);
    else this.commitDraft();
    this.active = null;
    return happened;
  }

  /** Drops the stroke in progress without saving it. */
  cancel(): void {
    if (!this.active) return;
    if (this.active.group && this.active.moved) {
      for (const item of this.active.group.originals) this.scene.replace(item);
      this.deps.renderer.invalidate();
    }
    if (this.active.edit && this.active.moved) {
      this.scene.replace(this.active.edit.original);
      this.deps.renderer.invalidate();
      this.deps.renderer.invalidateLive();
    }
    this.deps.renderer.drafts = [];
    this.deps.renderer.invalidateLive();
    this.active = null;
  }

  undo(): void {
    if (this.history.undo()) this.changed();
  }

  redo(): void {
    if (this.history.redo()) this.changed();
  }

  /** Removes every item, temporary ones included; the permanent ones can be undone. */
  clear(): void {
    for (const item of [...this.scene.list()]) {
      if (item.expiresAt !== undefined) this.scene.remove(item.id);
    }
    if (this.scene.size > 0) this.history.run({ type: 'clear', items: [...this.scene.list()] });
    this.changed();
  }

  private findContainer(target: Element | null): Element | null {
    return target ? findScrollContainer(this.deps.win, target) : null;
  }

  /** `repaint` false: the caller already painted the change on the committed layer. */
  private changed(repaint = true): void {
    if (this.selectedId !== null && !this.scene.has(this.selectedId)) this.selectedId = null;
    if (this.groupIds.some((id) => !this.scene.has(id))) {
      this.groupIds = this.groupIds.filter((id) => this.scene.has(id));
    }
    if (repaint) this.deps.renderer.invalidate();
    this.deps.renderer.invalidateLive();
    this.deps.onChange();
    this.deps.onSceneChange?.();
  }

  private styleFor(): Style {
    const settings = this.deps.getSettings();
    const group = styleGroup(settings.tool);
    return {
      color: settings.colors[group],
      width: settings.widths[group],
      alpha: settings.alphas[group],
      glow: group === 'highlighter' ? 0 : settings.glow,
    };
  }

  private beginDraft(active: Active): void {
    const tool = this.deps.getSettings().tool;
    active.draftKind = tool === 'pen' || tool === 'highlighter' ? 'freehand' : toShape(tool);
    active.style = this.styleFor();
    const frame = frameOf(this.deps.win, this.deps.doc, active.anchor);
    if (!frame) return;
    active.startLocal = toLocal(frame, active.start[0], active.start[1]);
    if (active.draftKind === 'freehand') active.points = [active.startLocal];
  }

  private extendDraft(active: Active, positions: readonly (readonly [number, number])[]): void {
    const frame = frameOf(this.deps.win, this.deps.doc, active.anchor);
    if (!frame || !active.draftKind) return;
    for (const [x, y] of positions) {
      const local = toLocal(frame, x, y);
      if (active.draftKind === 'freehand') {
        // A pen reports hundreds of positions a second: points closer than a pixel to the last
        // one add nothing to the line but make every repaint and every save heavier.
        const last = active.points[active.points.length - 1];
        if (last && Math.hypot(local[0] - last[0], local[1] - last[1]) < MIN_POINT_DISTANCE_PX) {
          continue;
        }
        active.points.push(local);
      } else active.points = [local];
    }
    const draft = this.draftItem(active, 'draft');
    this.deps.renderer.drafts = draft ? [draft] : [];
    this.deps.renderer.invalidateLive();
  }

  private draftItem(active: Active, id: string): Item | null {
    if (!active.draftKind || !active.style) return null;
    const base = { id, anchor: active.anchor, style: active.style };
    if (active.draftKind === 'freehand') {
      return { ...base, kind: 'freehand', points: active.points };
    }
    const end = active.points[0];
    if (!active.startLocal || !end) return null;
    return {
      ...base,
      kind: 'shape',
      shape: active.draftKind,
      box: rectFromPoints(active.startLocal, end),
    };
  }

  private commitDraft(): void {
    const active = this.active;
    if (!active?.draftKind) return;
    const item = this.draftItem(active, this.deps.newId());
    this.deps.renderer.drafts = [];
    this.deps.renderer.invalidateLive();
    active.draftKind = null;
    if (!item) return;
    if (item.kind === 'shape' && item.box.w < 2 && item.box.h < 2) return;
    const settings = this.deps.getSettings();
    if (settings.temporary) {
      this.scene.add({ ...item, expiresAt: this.deps.now() + settings.seconds * 1000 });
    } else {
      this.history.run({ type: 'add', item });
      if (item.kind === 'shape') this.selectedId = item.id;
      this.deps.renderer.paintCommitted(item);
      this.changed(false);
      return;
    }
    this.changed();
  }

  /**
   * Starts moving or resizing a shape when the press lands on a handle of the selected shape, or,
   * with the Select tool, on a shape. Returns true when an edit gesture began.
   */
  private beginEdit(sample: PointerSample, selecting: boolean): boolean {
    if (this.groupIds.length > 0 && this.beginGroupMove(sample, selecting)) return true;
    const container = sample.frameElement ? sample.frameElement : this.findContainer(sample.target);
    const pressAnchor = anchorForElement(this.deps.win, container);
    const common = {
      pointerId: sample.pointerId,
      pen: isPenLike(sample, this.deps.getSettings().forcePen),
      start: [sample.x, sample.y] as const,
      moved: false,
      draftKind: null,
      points: [],
      startLocal: null,
      style: null,
    };
    const selected = this.selected;
    if (selected) {
      const frame = frameOf(this.deps.win, this.deps.doc, selected.anchor);
      if (frame) {
        const local = toLocal(frame, sample.x, sample.y);
        const handle = hitHandle(selected.box, local, HANDLE_HIT_PX);
        // The center grip moves the shape in any tool; on a small shape the nearer of the grip
        // and a handle wins, so neither becomes unreachable.
        const [cx, cy] = centerOf(selected.box);
        const gripDistance = Math.hypot(local[0] - cx, local[1] - cy);
        const handleDistance = handle
          ? Math.hypot(
              local[0] - handlePositions(selected.box)[handle][0],
              local[1] - handlePositions(selected.box)[handle][1],
            )
          : Infinity;
        if (hitCenter(selected.box, local, GRIP_HIT_PX) && gripDistance <= handleDistance) {
          this.active = {
            ...common,
            anchor: selected.anchor,
            action: 'move',
            edit: { original: selected, handle: null, grab: local },
          };
          return true;
        }
        if (handle) {
          this.active = {
            ...common,
            anchor: selected.anchor,
            action: 'resize',
            edit: { original: selected, handle, grab: local },
          };
          return true;
        }
      }
    }
    if (!selecting) return false;
    const target = this.shapeAt(sample.x, sample.y);
    if (!target) return false;
    this.select(target.id);
    const frame = frameOf(this.deps.win, this.deps.doc, target.anchor);
    if (!frame) return false;
    this.active = {
      ...common,
      anchor: pressAnchor,
      action: 'move',
      edit: { original: target, handle: null, grab: toLocal(frame, sample.x, sample.y) },
    };
    return true;
  }

  /**
   * Starts moving the selected group when the press is on its center grip or, with the Select
   * tool, anywhere inside the box around the group.
   */
  private beginGroupMove(sample: PointerSample, selecting: boolean): boolean {
    const bounds = this.groupViewportBounds();
    if (!bounds) return false;
    const { union } = bounds;
    const center: Point = [union.x + union.w / 2, union.y + union.h / 2];
    const onGrip = Math.hypot(sample.x - center[0], sample.y - center[1]) <= GRIP_HIT_PX;
    const inside = pointInRect(inflateRect(union, SELECT_TOLERANCE_PX), [sample.x, sample.y]);
    if (!onGrip && !(selecting && inside)) return false;
    this.active = {
      pointerId: sample.pointerId,
      pen: isPenLike(sample, this.deps.getSettings().forcePen),
      start: [sample.x, sample.y],
      anchor: { kind: 'page' },
      action: 'move',
      moved: false,
      draftKind: null,
      points: [],
      startLocal: null,
      style: null,
      group: { originals: this.groupItems(), start: [sample.x, sample.y] },
    };
    return true;
  }

  private groupMove(active: Active, sample: PointerSample): boolean {
    const group = active.group;
    if (!group) return false;
    if (!active.moved) {
      if (Math.hypot(sample.x - active.start[0], sample.y - active.start[1]) < MOVE_THRESHOLD_PX) {
        return false;
      }
      active.moved = true;
    }
    for (const original of group.originals) {
      const frame = frameOf(this.deps.win, this.deps.doc, original.anchor);
      if (!frame) continue;
      const from = toLocal(frame, group.start[0], group.start[1]);
      const to = toLocal(frame, sample.x, sample.y);
      this.scene.replace(translateItem(original, to[0] - from[0], to[1] - from[1]));
    }
    this.deps.renderer.invalidate();
    this.deps.renderer.invalidateLive();
    return true;
  }

  private commitGroupMove(active: Active): void {
    const group = active.group;
    if (!group || !active.moved) return;
    const commands: Command[] = [];
    for (const before of group.originals) {
      const after = this.scene.get(before.id);
      if (after) commands.push({ type: 'update', before, after });
      this.scene.replace(before); // history.run applies the new state itself
    }
    if (commands.length > 0) this.history.run({ type: 'batch', commands });
    this.changed();
  }

  private marqueeMove(active: Active, sample: PointerSample): boolean {
    if (!active.moved) {
      if (Math.hypot(sample.x - active.start[0], sample.y - active.start[1]) < MOVE_THRESHOLD_PX) {
        return false;
      }
      active.moved = true;
    }
    active.marqueeEnd = [sample.x, sample.y];
    this.deps.renderer.invalidateLive();
    return true;
  }

  /** Selects every permanent item that lies entirely inside the rectangle that was dragged. */
  private finishMarquee(active: Active): void {
    const end = active.marqueeEnd;
    this.deps.renderer.invalidateLive();
    if (!active.moved || !end) return;
    const ids: string[] = [];
    for (const key of this.scene.anchorKeys()) {
      const frame = frameOf(this.deps.win, this.deps.doc, anchorFromKey(key));
      if (!frame) continue;
      const area = rectFromPoints(
        toLocal(frame, active.start[0], active.start[1]),
        toLocal(frame, end[0], end[1]),
      );
      for (const item of this.scene.query(key, area)) {
        if (item.expiresAt === undefined && rectContains(area, itemExtent(item))) ids.push(item.id);
      }
    }
    const order = this.scene.list();
    ids.sort((a, b) => order.findIndex((i) => i.id === a) - order.findIndex((i) => i.id === b));
    if (ids.length === 0) this.select(null);
    else this.selectGroup(ids);
  }

  /** The topmost permanent shape under a viewport point, across every anchor. */
  private shapeAt(clientX: number, clientY: number): ShapeItem | null {
    const order = this.scene.list();
    let best: ShapeItem | null = null;
    let bestIndex = -1;
    for (const key of this.scene.anchorKeys()) {
      const frame = frameOf(this.deps.win, this.deps.doc, anchorFromKey(key));
      if (!frame) continue;
      const local = toLocal(frame, clientX, clientY);
      const near = inflateRect({ x: local[0], y: local[1], w: 0, h: 0 }, SELECT_TOLERANCE_PX + 1);
      const shapes = this.scene
        .query(key, near)
        .filter((i): i is ShapeItem => i.kind === 'shape' && i.expiresAt === undefined);
      const hit = pickShape(shapes, local, SELECT_TOLERANCE_PX);
      const index = hit ? order.indexOf(hit) : -1;
      if (hit && index > bestIndex) {
        best = hit;
        bestIndex = index;
      }
    }
    return best;
  }

  private editMove(active: Active, sample: PointerSample): boolean {
    const edit = active.edit;
    if (!edit) return false;
    if (!active.moved) {
      if (Math.hypot(sample.x - active.start[0], sample.y - active.start[1]) < MOVE_THRESHOLD_PX) {
        return false;
      }
      active.moved = true;
    }
    const frame = frameOf(this.deps.win, this.deps.doc, edit.original.anchor);
    if (!frame) return true;
    const local = toLocal(frame, sample.x, sample.y);
    const next = edit.handle
      ? resizeShape(edit.original, edit.handle, local, sample.shift === true)
      : moveShape(edit.original, local[0] - edit.grab[0], local[1] - edit.grab[1]);
    this.scene.replace(next);
    this.deps.renderer.invalidate();
    this.deps.renderer.invalidateLive();
    return true;
  }

  private commitEdit(active: Active): void {
    const edit = active.edit;
    if (!edit?.original || !active.moved) return;
    const after = this.scene.get(edit.original.id);
    if (!after) return;
    this.scene.replace(edit.original);
    this.history.run({ type: 'update', before: edit.original, after });
    this.changed();
  }

  private eraseAt(clientX: number, clientY: number): void {
    let erased = false;
    for (const key of this.scene.anchorKeys()) {
      const frame = frameOf(this.deps.win, this.deps.doc, anchorFromKey(key));
      if (!frame) continue;
      const item = findErasable(
        this.scene,
        key,
        toLocal(frame, clientX, clientY),
        ERASER_RADIUS_PX,
      );
      if (!item) continue;
      if (item.expiresAt !== undefined) this.scene.remove(item.id);
      else {
        this.history.run({
          type: 'remove',
          item,
          position: this.scene.list().indexOf(item),
        });
      }
      erased = true;
    }
    if (erased) this.changed();
  }
}

function toShape(tool: string): ShapeKind {
  return tool === 'ellipse' || tool === 'triangle' ? tool : 'rect';
}
