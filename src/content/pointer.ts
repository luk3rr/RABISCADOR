/*
 * Filename: src/content/pointer.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { Engine, PointerSample } from './engine';

/** How long after a stroke the click that follows it is swallowed. */
const CLICK_GUARD_MS = 400;

interface Offset {
  readonly x: number;
  readonly y: number;
}

/**
 * Connects DOM events to the engine: pointer events become samples, and everything that would let
 * the page react to a stroke (scroll, selection, drag, click, context menu) is held back while one
 * is in progress. Same-origin iframes get the same listeners, with their offset added.
 */
export class PointerWiring {
  private lastStrokeAt = 0;
  private readonly detachers: (() => void)[] = [];
  private readonly attachedDocs = new WeakSet<Document>();

  constructor(
    private readonly doc: Document,
    private readonly win: Window,
    private readonly engine: Engine,
    private readonly host: Element,
    private readonly onSample: (sample: PointerSample) => void,
    private readonly invalidate: () => void,
    private readonly now: () => number = () => Date.now(),
  ) {}

  attach(): void {
    this.attachDocument(this.doc, this.win, null);
    this.watchFrames();
  }

  detach(): void {
    for (const detach of this.detachers.splice(0)) detach();
  }

  private watchFrames(): void {
    for (const frame of Array.from(this.doc.querySelectorAll('iframe'))) this.attachFrame(frame);
  }

  private attachFrame(frame: HTMLIFrameElement): void {
    const connect = (): void => {
      let inner: Document | null;
      try {
        inner = frame.contentDocument;
      } catch {
        return; // Cross-origin: not reachable (backlog BL-4).
      }
      const innerWin = frame.contentWindow;
      if (!inner || !innerWin || this.attachedDocs.has(inner)) return;
      this.attachDocument(inner, innerWin, frame);
    };
    connect();
    frame.addEventListener('load', connect);
    this.detachers.push(() => {
      frame.removeEventListener('load', connect);
    });
  }

  private attachDocument(doc: Document, win: Window, frame: HTMLIFrameElement | null): void {
    this.attachedDocs.add(doc);
    const offset = (): Offset => {
      if (!frame) return { x: 0, y: 0 };
      const rect = frame.getBoundingClientRect();
      return { x: rect.left + frame.clientLeft, y: rect.top + frame.clientTop };
    };
    const fromBar = (event: Event): boolean => event.composedPath().includes(this.host);
    const capture = { capture: true } as const;
    const nonPassive = { capture: true, passive: false } as const;

    const sampleOf = (event: PointerEvent): PointerSample => {
      const o = offset();
      const coalesced =
        typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : [];
      return {
        x: event.clientX + o.x,
        y: event.clientY + o.y,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        buttons: event.buttons,
        width: event.width,
        height: event.height,
        isPrimary: event.isPrimary,
        shift: event.shiftKey,
        target: event.target instanceof Element ? event.target : null,
        frameElement: frame,
        trail: coalesced.map((e) => [e.clientX + o.x, e.clientY + o.y] as const),
      };
    };

    const onDown = (event: PointerEvent): void => {
      if (fromBar(event)) return;
      const sample = sampleOf(event);
      this.onSample(sample);
      if (this.engine.pointerDown(sample)) event.preventDefault();
    };
    const onMove = (event: PointerEvent): void => {
      if (!this.engine.engaged) return;
      if (this.engine.pointerMove(sampleOf(event))) event.preventDefault();
    };
    const onUp = (event: PointerEvent): void => {
      if (this.engine.pointerUp(sampleOf(event))) this.lastStrokeAt = this.now();
    };
    const onCancel = (): void => {
      // The browser took the gesture over (a pan or a pinch): drop the stroke.
      if (this.engine.engaged) this.engine.cancel();
    };
    const holdWhileEngaged = (event: Event): void => {
      if (this.engine.engaged && !fromBar(event)) event.preventDefault();
    };
    const recentStroke = (): boolean => this.now() - this.lastStrokeAt < CLICK_GUARD_MS;
    const onClick = (event: Event): void => {
      const own = event.target instanceof Element && event.target.hasAttribute('data-rabiscador');
      if (recentStroke() && !fromBar(event) && !own) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const onContextMenu = (event: Event): void => {
      if ((this.engine.engaged || recentStroke()) && !fromBar(event)) event.preventDefault();
    };

    doc.addEventListener('pointerdown', onDown, nonPassive);
    doc.addEventListener('pointermove', onMove, nonPassive);
    doc.addEventListener('pointerup', onUp, capture);
    doc.addEventListener('pointercancel', onCancel, capture);
    doc.addEventListener('touchmove', holdWhileEngaged, nonPassive);
    doc.addEventListener('selectstart', holdWhileEngaged, nonPassive);
    doc.addEventListener('dragstart', holdWhileEngaged, nonPassive);
    doc.addEventListener('click', onClick, capture);
    doc.addEventListener('contextmenu', onContextMenu, capture);
    win.addEventListener('scroll', this.invalidate, { capture: true, passive: true });
    this.detachers.push(() => {
      doc.removeEventListener('pointerdown', onDown, nonPassive);
      doc.removeEventListener('pointermove', onMove, nonPassive);
      doc.removeEventListener('pointerup', onUp, capture);
      doc.removeEventListener('pointercancel', onCancel, capture);
      doc.removeEventListener('touchmove', holdWhileEngaged, nonPassive);
      doc.removeEventListener('selectstart', holdWhileEngaged, nonPassive);
      doc.removeEventListener('dragstart', holdWhileEngaged, nonPassive);
      doc.removeEventListener('click', onClick, capture);
      doc.removeEventListener('contextmenu', onContextMenu, capture);
      win.removeEventListener('scroll', this.invalidate, capture);
      this.attachedDocs.delete(doc);
    });
  }
}
