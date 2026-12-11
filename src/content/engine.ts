/*
 * Filename: src/content/engine.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { findErasable } from '../core/eraser';
import { History } from '../core/history';
import { classify, hasPenButton, isPenLike, resolveMode, type InputMode } from '../core/input';
import { rectFromPoints } from '../core/geometry';
import type { Scene } from '../core/scene';
import { styleGroup, type Settings } from '../core/settings';
import {
  anchorFromKey,
  type Anchor,
  type Item,
  type Point,
  type ShapeKind,
  type Style,
} from '../core/types';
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
}

type ActiveAction = 'draw' | 'erase';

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
}

/** Pixels the pointer must travel before a touch becomes a stroke (so taps still click). */
export const MOVE_THRESHOLD_PX = 4;
export const ERASER_RADIUS_PX = 16;

/**
 * The drawing controller: turns pointer samples into strokes, shapes and erasures on the scene,
 * following the input rules of core/input. It never touches DOM events itself (pointer.ts does).
 */
export class Engine {
  readonly scene: Scene;
  readonly history: History;
  paused = false;
  penSeen = false;
  private penSeenOnTouchDevice = false;
  private active: Active | null = null;

  constructor(private readonly deps: EngineDeps) {
    this.scene = deps.scene;
    this.history = new History(this.scene);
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
      if (this.active.pointerId !== sample.pointerId) this.cancel();
      return false;
    }
    if (!sample.isPrimary) return false;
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
    if (action === 'ignore' || action === 'select') return false;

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

    if (!active.moved) {
      if (Math.hypot(sample.x - active.start[0], sample.y - active.start[1]) < MOVE_THRESHOLD_PX) {
        return false;
      }
      active.moved = true;
      if (active.action === 'draw') this.beginDraft(active);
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
    this.commitDraft();
    this.active = null;
    return happened;
  }

  /** Drops the stroke in progress without saving it. */
  cancel(): void {
    if (!this.active) return;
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

  private changed(): void {
    this.deps.renderer.invalidate();
    this.deps.onChange();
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
      if (active.draftKind === 'freehand') active.points.push(local);
      else active.points = [local];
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
    }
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
