/*
 * Filename: src/content/app.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { createIdGenerator } from '../core/ids';
import { Scene } from '../core/scene';
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from '../core/settings';
import { t } from '../shared/i18n';
import type { CaptureMessage, CaptureResponse } from '../shared/messages';
import { Bar } from './bar';
import { Engine, type PointerSample } from './engine';
import { PointerWiring } from './pointer';
import { Renderer } from './renderer';
import { Screenshotter, downloadBlob, type ScreenshotKind } from './screenshot';
import { nullSettingsStore, type SettingsStore } from './settings-store';

const HOST_ID = 'rabiscador-host';

/**
 * The content-script application: the drawing surface (renderer, engine, event wiring), the bar,
 * the keyboard shortcuts and the remembered settings.
 */
export class App {
  readonly engine: Engine;
  readonly renderer: Renderer;
  private settings: Settings = DEFAULT_SETTINGS;
  private readonly host: HTMLElement;
  private readonly bar: Bar;
  private readonly wiring: PointerWiring;
  private active = false;
  private resizeObserver: ResizeObserver | null = null;
  /** Test hook: receives every screenshot taken (never set in the published build). */
  onScreenshot: ((blob: Blob) => void) | null = null;
  private readonly screenshotter: Screenshotter;
  private loaded = false;
  /** Changes made before the stored settings arrived; they win over the stored values. */
  private pending: Partial<Settings> = {};

  constructor(
    private readonly doc: Document,
    private readonly win: Window,
    private readonly store: SettingsStore = nullSettingsStore,
    send: (message: CaptureMessage) => Promise<CaptureResponse> = () =>
      Promise.resolve({ ok: false, error: 'capture is not available' }),
  ) {
    const scene = new Scene();
    this.renderer = new Renderer(doc, win, scene);
    this.renderer.onExpired = () => {
      this.refresh();
    };
    this.host = doc.createElement('div');
    this.host.id = HOST_ID;
    this.bar = new Bar(doc, this.host.attachShadow({ mode: 'open' }), {
      update: (partial) => {
        this.apply(partial);
      },
      undo: () => {
        this.engine.undo();
      },
      redo: () => {
        this.engine.redo();
      },
      clear: () => {
        this.engine.clear();
      },
      deleteSelected: () => {
        this.engine.deleteSelected();
      },
      screenshot: (kind) => {
        void this.takeScreenshot(kind);
      },
      togglePause: () => {
        this.engine.paused = !this.engine.paused;
        this.refresh();
      },
      close: () => {
        this.setActive(false);
      },
    });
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
    this.screenshotter = new Screenshotter({
      doc,
      win,
      renderer: this.renderer,
      setBarHidden: (hidden) => {
        this.host.style.display = hidden ? 'none' : '';
      },
      send,
      deliver: (blob, name) => {
        this.onScreenshot?.(blob);
        downloadBlob(doc, blob, name);
      },
      now: () => new Date(),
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
    this.refresh();
  }

  isActive(): boolean {
    return this.active;
  }

  toggle(): boolean {
    this.setActive(!this.active);
    return this.active;
  }

  /** Applies a (partial) settings object, validated like stored data, and remembers it. */
  setSettings(partial: unknown): void {
    this.apply(partial as Partial<Settings>);
  }

  getSettings(): Settings {
    return this.settings;
  }

  /** Takes a screenshot and tells the user how it went. */
  async takeScreenshot(kind: ScreenshotKind): Promise<void> {
    if (this.screenshotter.working) return;
    this.bar.toast(t('shot_working'));
    const outcome = await this.screenshotter.capture(kind);
    if (outcome.status === 'failed') {
      this.host.dataset['lastError'] = outcome.reason;
      this.bar.toast(t('shot_failed'), true);
    } else this.bar.toast(t(`shot_${outcome.status}`, outcome.name));
  }

  private apply(partial: Partial<Settings>): void {
    this.settings = sanitizeSettings({ ...this.settings, ...partial });
    if (!this.loaded) this.pending = { ...this.pending, ...partial };
    this.refresh();
    if (this.loaded) void this.store.save(this.settings).catch(() => undefined);
  }

  /** Brings the remembered settings in once; what the user changed meanwhile is kept on top. */
  private async restoreSettings(): Promise<void> {
    try {
      const stored = await this.store.load();
      this.settings = sanitizeSettings({ ...stored, ...this.pending });
    } catch {
      // Unreadable storage: keep what we have.
    }
    this.loaded = true;
    this.pending = {};
    this.refresh();
  }

  private setActive(value: boolean): void {
    if (value === this.active) return;
    this.active = value;
    if (value) {
      this.doc.documentElement.append(this.host);
      this.renderer.mount();
      this.wiring.attach();
      this.doc.addEventListener('keydown', this.onKey, true);
      this.win.addEventListener('resize', this.onResize);
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          this.renderer.invalidate();
        });
        this.resizeObserver.observe(this.doc.body);
      }
      this.renderer.invalidate();
      if (!this.loaded) void this.restoreSettings();
    } else {
      this.engine.cancel();
      this.wiring.detach();
      this.doc.removeEventListener('keydown', this.onKey, true);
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

  /** Desktop shortcuts: undo, redo and closing the settings panel. */
  private readonly onKey = (event: KeyboardEvent): void => {
    const target = event.target;
    const typing =
      target instanceof HTMLElement &&
      target !== this.host &&
      (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName));
    if (event.key === 'Escape') {
      if (this.bar.closePanel()) event.preventDefault();
      return;
    }
    if (!typing && (event.key === 'Delete' || event.key === 'Backspace') && this.engine.selected) {
      this.engine.deleteSelected();
      event.preventDefault();
      return;
    }
    if (typing || !(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === 'z' && !event.shiftKey) this.engine.undo();
    else if ((key === 'z' && event.shiftKey) || key === 'y') this.engine.redo();
    else return;
    event.preventDefault();
  };

  private report(sample: PointerSample): void {
    this.host.dataset['lastPointerType'] = sample.pointerType;
    this.host.dataset['lastButtons'] = String(sample.buttons);
    this.refresh();
  }

  private refresh(): void {
    const mode = this.engine.mode;
    this.host.dataset['penSeen'] = String(this.engine.penSeen);
    this.host.dataset['mode'] = mode;
    this.host.dataset['items'] = String(this.engine.scene.size);
    this.bar.sync(
      this.settings,
      {
        paused: this.engine.paused,
        penSeen: this.engine.penSeen,
        selected: this.engine.selected !== null,
        mode,
      },
      this.engine.history.canUndo,
      this.engine.history.canRedo,
    );
  }
}
