/*
 * Filename: src/content/diagnostics.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { DiagLog, type DiagEvent } from '../core/diagnostics';

const POINTER_EVENTS = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'pointercancel',
  'gotpointercapture',
  'lostpointercapture',
] as const;
const OTHER_EVENTS = ['keydown', 'keyup', 'wheel'] as const;
const MOUSE_EVENTS = ['mousedown', 'mouseup', 'auxclick', 'contextmenu', 'click'] as const;
const TOUCH_EVENTS = ['touchstart', 'touchend', 'touchcancel'] as const;

/**
 * Pen diagnostics (setting "Pen diagnostics"): watches the raw input events of the page and what
 * the engine decided, so that what a given pen and browser really send can be read on the screen.
 * It only listens; nothing is stored or sent, and it is off unless the user turns it on.
 */
export class Diagnostics {
  readonly log = new DiagLog();
  private readonly started: number;
  private detach: (() => void) | null = null;
  private flushPending = false;

  constructor(
    private readonly doc: Document,
    private readonly onChange: (text: string) => void,
    private readonly now: () => number = () => performance.now(),
    private readonly schedule: (flush: () => void) => void = (flush) => {
      requestAnimationFrame(flush);
    },
  ) {
    this.started = this.now();
  }

  get running(): boolean {
    return this.detach !== null;
  }

  start(): void {
    if (this.detach) return;
    const record = (event: Event): void => {
      this.record(this.describe(event));
    };
    const options = { capture: true, passive: true } as const;
    const types = [...POINTER_EVENTS, ...MOUSE_EVENTS, ...TOUCH_EVENTS, ...OTHER_EVENTS];
    for (const type of types) this.doc.addEventListener(type, record, options);
    this.detach = () => {
      for (const type of types) this.doc.removeEventListener(type, record, options);
    };
    this.record({ at: this.elapsed(), type: 'diagnostics on' });
  }

  stop(): void {
    this.detach?.();
    this.detach = null;
    this.log.clear();
    this.onChange('');
  }

  /** What the engine decided about the last press (draw, erase, ...), shown after the events. */
  note(text: string): void {
    if (this.detach) this.record({ at: this.elapsed(), type: 'engine', note: text });
  }

  private elapsed(): number {
    return this.now() - this.started;
  }

  private record(event: DiagEvent): void {
    this.log.add(event);
    // Coalesce panel updates to one per frame: pointermove bursts must not cost a DOM write each.
    if (this.flushPending) return;
    this.flushPending = true;
    this.schedule(() => {
      this.flushPending = false;
      if (this.detach) this.onChange(this.log.text());
    });
  }

  private describe(event: Event): DiagEvent {
    const at = this.elapsed();
    if ('pointerType' in event) {
      const e = event as PointerEvent;
      return {
        at,
        type: e.type,
        pointerType: e.pointerType,
        button: e.button,
        buttons: e.buttons,
        pressure: e.pressure,
        pointerId: e.pointerId,
        isPrimary: e.isPrimary,
      };
    }
    if ('buttons' in event) {
      const e = event as MouseEvent;
      return { at, type: e.type, button: e.button, buttons: e.buttons };
    }
    if ('touches' in event) {
      const touches = (event as TouchEvent).touches.length;
      return { at, type: event.type, note: `${String(touches)} touches` };
    }
    if ('key' in event)
      return { at, type: event.type, note: `key ${(event as KeyboardEvent).key}` };
    return { at, type: event.type };
  }
}
