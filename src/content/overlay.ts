/*
 * Filename: src/content/overlay.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { t } from '../shared/i18n';

type Point = readonly [number, number];

interface Stroke {
  readonly points: Point[];
}

const HOST_ID = 'rabiscador-host';

/**
 * Walking skeleton of the drawing surface: a full-screen canvas, a minimal bar and a freehand
 * stroke for any pointer. It is replaced by the real engine in UNIT-3 and UNIT-4.
 */
export class Overlay {
  private readonly canvas: HTMLCanvasElement;
  private readonly host: HTMLElement;
  private readonly status: HTMLElement;
  private readonly strokes: Stroke[] = [];
  private current: Stroke | null = null;
  private active = false;

  constructor(private readonly doc: Document) {
    this.canvas = doc.createElement('canvas');
    Object.assign(this.canvas.style, {
      position: 'fixed',
      left: '0',
      top: '0',
      width: '100vw',
      height: '100vh',
      pointerEvents: 'none',
      zIndex: '2147483646',
    });
    this.host = doc.createElement('div');
    this.host.id = HOST_ID;
    const root = this.host.attachShadow({ mode: 'open' });
    const bar = doc.createElement('div');
    Object.assign(bar.style, {
      position: 'fixed',
      left: '0',
      right: '0',
      bottom: '0',
      display: 'flex',
      gap: '8px',
      alignItems: 'center',
      padding: '6px 10px',
      background: 'rgba(255,255,255,0.97)',
      boxShadow: '0 -2px 10px rgba(0,0,0,0.2)',
      font: '14px system-ui, sans-serif',
      color: '#222',
      zIndex: '2147483647',
    });
    const close = doc.createElement('button');
    close.textContent = '✕';
    close.title = t('bar_close');
    close.setAttribute('aria-label', t('bar_close'));
    close.addEventListener('click', () => {
      this.setActive(false);
    });
    this.status = doc.createElement('span');
    bar.append(close, this.status);
    root.append(bar);
  }

  isActive(): boolean {
    return this.active;
  }

  toggle(): boolean {
    this.setActive(!this.active);
    return this.active;
  }

  private setActive(value: boolean): void {
    if (value === this.active) return;
    this.active = value;
    const win = this.doc.defaultView;
    if (!win) return;
    if (value) {
      this.doc.documentElement.append(this.canvas, this.host);
      this.doc.documentElement.style.touchAction = 'none';
      this.resize(win);
      this.listen(win, true);
    } else {
      this.listen(win, false);
      this.doc.documentElement.style.touchAction = '';
      this.canvas.remove();
      this.host.remove();
    }
  }

  private readonly onResize = (): void => {
    const win = this.doc.defaultView;
    if (win) this.resize(win);
  };
  private readonly onScroll = (): void => {
    this.render();
  };

  private readonly onDown = (event: PointerEvent): void => {
    this.report(event);
    if (event.composedPath().includes(this.host)) return;
    event.preventDefault();
    this.current = { points: [this.toPage(event)] };
    this.strokes.push(this.current);
    this.render();
  };
  private readonly onMove = (event: PointerEvent): void => {
    if (!this.current) return;
    event.preventDefault();
    this.current.points.push(this.toPage(event));
    this.render();
  };
  private readonly onUp = (): void => {
    this.current = null;
  };

  private listen(win: Window, on: boolean): void {
    const capture = { capture: true };
    const doc = this.doc;
    if (on) {
      doc.addEventListener('pointerdown', this.onDown, capture);
      doc.addEventListener('pointermove', this.onMove, capture);
      doc.addEventListener('pointerup', this.onUp, capture);
      doc.addEventListener('pointercancel', this.onUp, capture);
      win.addEventListener('resize', this.onResize);
      win.addEventListener('scroll', this.onScroll, capture);
    } else {
      doc.removeEventListener('pointerdown', this.onDown, capture);
      doc.removeEventListener('pointermove', this.onMove, capture);
      doc.removeEventListener('pointerup', this.onUp, capture);
      doc.removeEventListener('pointercancel', this.onUp, capture);
      win.removeEventListener('resize', this.onResize);
      win.removeEventListener('scroll', this.onScroll, capture);
    }
  }

  private report(event: PointerEvent): void {
    this.status.textContent = `${t('bar_pointer')}: ${event.pointerType}`;
    this.host.dataset['lastPointerType'] = event.pointerType;
    this.host.dataset['lastButtons'] = String(event.buttons);
  }

  private toPage(event: PointerEvent): Point {
    const win = this.doc.defaultView;
    return [event.clientX + (win?.scrollX ?? 0), event.clientY + (win?.scrollY ?? 0)];
  }

  private resize(win: Window): void {
    const ratio = win.devicePixelRatio || 1;
    this.canvas.width = Math.round(win.innerWidth * ratio);
    this.canvas.height = Math.round(win.innerHeight * ratio);
    this.render();
  }

  private render(): void {
    const win = this.doc.defaultView;
    const ctx = this.canvas.getContext('2d');
    if (!win || !ctx) return;
    const ratio = win.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(ratio, 0, 0, ratio, -win.scrollX * ratio, -win.scrollY * ratio);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1e63d6';
    for (const stroke of this.strokes) {
      ctx.beginPath();
      stroke.points.forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  }
}
