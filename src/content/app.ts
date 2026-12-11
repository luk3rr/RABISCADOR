/*
 * Filename: src/content/app.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { Scene } from '../core/scene';
import { createIdGenerator } from '../core/ids';
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from '../core/settings';
import { t } from '../shared/i18n';
import { Engine, type PointerSample } from './engine';
import { PointerWiring } from './pointer';
import { Renderer } from './renderer';

const HOST_ID = 'rabiscador-host';

/**
 * The content-script application: the drawing surface (renderer, engine, event wiring) plus a
 * minimal bar. The full toolbar replaces the stub bar in UNIT-4.
 */
export class App {
  readonly engine: Engine;
  readonly renderer: Renderer;
  private settings: Settings = DEFAULT_SETTINGS;
  private readonly host: HTMLElement;
  private readonly status: HTMLElement;
  private readonly wiring: PointerWiring;
  private active = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    private readonly doc: Document,
    private readonly win: Window,
  ) {
    const scene = new Scene();
    this.renderer = new Renderer(doc, win, scene);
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

    this.renderer.onExpired = () => {
      this.refresh();
    };
    this.engine = new Engine({
      doc,
      win,
      renderer: this.renderer,
      scene,
      getSettings: () => this.settings,
      newId: createIdGenerator(),
      now: () => Date.now(),
      touchCapable: win.navigator.maxTouchPoints > 0,
      onChange: () => {
        this.refresh();
      },
    });
    this.wiring = new PointerWiring(
      doc,
      win,
      this.engine,
      this.host,
      (sample) => {
        this.report(sample);
      },
      () => {
        this.renderer.invalidate();
      },
    );
  }

  isActive(): boolean {
    return this.active;
  }

  toggle(): boolean {
    this.setActive(!this.active);
    return this.active;
  }

  /** Applies a (partial) settings object, validated like stored data. */
  setSettings(partial: unknown): void {
    this.settings = sanitizeSettings({ ...this.settings, ...(partial as object) });
    this.refresh();
  }

  getSettings(): Settings {
    return this.settings;
  }

  private setActive(value: boolean): void {
    if (value === this.active) return;
    this.active = value;
    if (value) {
      this.doc.documentElement.append(this.host);
      this.renderer.mount();
      this.wiring.attach();
      this.win.addEventListener('resize', this.onResize);
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          this.renderer.invalidate();
        });
        this.resizeObserver.observe(this.doc.body);
      }
      this.renderer.invalidate();
    } else {
      this.engine.cancel();
      this.wiring.detach();
      this.win.removeEventListener('resize', this.onResize);
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      this.renderer.unmount();
      this.host.remove();
    }
  }

  private readonly onResize = (): void => {
    this.renderer.resize();
  };

  private report(sample: PointerSample): void {
    this.host.dataset['lastPointerType'] = sample.pointerType;
    this.host.dataset['lastButtons'] = String(sample.buttons);
    this.refresh();
  }

  private refresh(): void {
    this.host.dataset['penSeen'] = String(this.engine.penSeen);
    this.host.dataset['mode'] = this.engine.mode;
    this.host.dataset['items'] = String(this.engine.scene.size);
    this.status.textContent = `${t('bar_pointer')}: ${this.host.dataset['lastPointerType'] ?? '-'}`;
  }
}
