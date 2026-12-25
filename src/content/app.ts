/*
 * Filename: src/content/app.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { forceStyle } from './force-style';
import { createIdGenerator } from '../core/ids';
import { pageKey } from '../core/pagekey';
import { Scene } from '../core/scene';
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from '../core/settings';
import { t } from '../shared/i18n';
import type { CaptureMessage, CaptureResponse } from '../shared/messages';
import { Bar } from './bar';
import { Diagnostics } from './diagnostics';
import { Engine, type PointerSample } from './engine';
import { PointerWiring } from './pointer';
import { Renderer } from './renderer';
import { Screenshotter, downloadBlob, type ScreenshotKind } from './screenshot';
import type { PageRepository } from '../storage/repository';
import { nullSettingsStore, type SettingsStore } from './settings-store';

const HOST_ID = 'rabiscador-host';
const SAVE_DELAY_MS = 800;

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
  private readonly diagnostics: Diagnostics;
  private active = false;
  private resizeObserver: ResizeObserver | null = null;
  /** Told whenever the bar is turned on or off (the background remembers it for reloads). */
  onActiveChange: ((active: boolean) => void) | null = null;
  /** Test hook: receives every screenshot taken (never set in the published build). */
  onScreenshot: ((blob: Blob) => void) | null = null;
  private readonly screenshotter: Screenshotter;
  private loaded = false;
  /** The saved drawings of this page were read (or there is nothing to read). */
  private pageLoaded = false;
  private saveTimer: number | undefined;
  /** Changes made before the stored settings arrived; they win over the stored values. */
  private pending: Partial<Settings> = {};

  constructor(
    private readonly doc: Document,
    private readonly win: Window,
    private readonly store: SettingsStore = nullSettingsStore,
    send: (message: CaptureMessage) => Promise<CaptureResponse> = () =>
      Promise.resolve({ ok: false, error: 'capture is not available' }),
    private readonly repo: PageRepository | null = null,
    oneFile: () => Promise<boolean> = () => Promise.resolve(false),
  ) {
    const scene = new Scene();
    this.renderer = new Renderer(doc, win, scene);
    this.renderer.onExpired = () => {
      this.refresh();
    };
    this.host = doc.createElement('div');
    this.host.id = HOST_ID;
    forceStyle(this.host, { display: 'block', visibility: 'visible' });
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
      forgetPage: () => {
        void this.forgetPage();
      },
      togglePause: () => {
        this.engine.paused = !this.engine.paused;
        this.refresh();
      },
      close: () => {
        this.setActive(false);
      },
    });
    this.diagnostics = new Diagnostics(doc, (text) => {
      this.bar.showDiagnostics(text);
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
      onSceneChange: () => {
        this.scheduleSave();
      },
      onNote: (note) => {
        this.diagnostics.note(note);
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
      oneFile,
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

  /** Turns on if it is off (idempotent); used to bring the bar back after a reload. */
  activate(): void {
    this.setActive(true);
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
    const wasSaving = this.settings.saveEnabled;
    this.settings = sanitizeSettings({ ...this.settings, ...partial });
    if (!wasSaving && this.settings.saveEnabled && this.loaded) void this.enableSaving();
    if (!this.loaded) this.pending = { ...this.pending, ...partial };
    this.refresh();
    if (this.loaded) void this.store.save(this.settings).catch(() => undefined);
  }

  /** Brings the remembered settings in once; what the user changed meanwhile is kept on top. */
  private async restoreSettings(): Promise<void> {
    try {
      const stored = await this.store.load();
      const changedMeanwhile = Object.keys(this.pending).length > 0;
      this.settings = sanitizeSettings({ ...stored, ...this.pending });
      // What the user changed before the stored values arrived must be remembered too.
      if (changedMeanwhile) void this.store.save(this.settings).catch(() => undefined);
    } catch {
      // Unreadable storage: keep what we have.
    }
    this.loaded = true;
    this.pending = {};
    if (this.settings.saveEnabled) await this.loadPage();
    this.pageLoaded = true;
    // Strokes drawn before the saved page was read were not saved yet.
    if (this.engine.scene.size > 0) this.scheduleSave();
    this.refresh();
  }

  private get key(): string | null {
    return pageKey(this.win.location.href);
  }

  /** Puts the saved drawings of this page into the scene (ones already there are kept). */
  private async loadPage(): Promise<number> {
    const key = this.key;
    if (!this.repo || key === null) return 0;
    try {
      const data = await this.repo.load(key);
      let added = 0;
      for (const item of data?.items ?? []) {
        if (!this.engine.scene.has(item.id)) {
          this.engine.scene.add(item);
          added++;
        }
      }
      if (added > 0) this.renderer.invalidate();
      return added;
    } catch {
      return 0;
    }
  }

  /** The user switched "save on this page" on: bring the old drawings in, then save everything. */
  private async enableSaving(): Promise<void> {
    await this.loadPage();
    this.pageLoaded = true;
    this.refresh();
    this.scheduleSave();
  }

  /** Shows the saved drawings without the bar or any input handling (automatic restore). */
  async showRestored(): Promise<boolean> {
    if (this.active) return false;
    if (!this.loaded) await this.restoreSettings();
    if (!this.settings.saveEnabled || this.engine.scene.size === 0) return false;
    this.renderer.mount();
    this.renderer.invalidate();
    return true;
  }

  private scheduleSave(): void {
    if (!this.repo || !this.settings.saveEnabled || !this.pageLoaded) return;
    this.win.clearTimeout(this.saveTimer);
    this.saveTimer = this.win.setTimeout(() => {
      void this.saveNow();
    }, SAVE_DELAY_MS);
  }

  /** Writes the page now; tells the user when the storage limit is reached. */
  async saveNow(): Promise<void> {
    const key = this.key;
    if (!this.repo || key === null || !this.settings.saveEnabled) return;
    const result = await this.repo.save(key, this.engine.scene.list());
    if (result.ok) {
      this.host.dataset['saves'] = String(Number(this.host.dataset['saves'] ?? 0) + 1);
    } else {
      this.bar.toast(t(result.reason === 'quota' ? 'save_quota' : 'save_failed'), true);
    }
  }

  /** Forgets the saved copy of this page (the drawings on screen stay until the page closes). */
  async forgetPage(): Promise<void> {
    const key = this.key;
    if (!this.repo || key === null) return;
    this.win.clearTimeout(this.saveTimer);
    await this.repo.forget(key);
    this.apply({ saveEnabled: false });
    this.bar.toast(t('forget_page_done'));
  }

  private setActive(value: boolean): void {
    if (value === this.active) return;
    this.active = value;
    this.onActiveChange?.(value);
    if (value) {
      this.doc.documentElement.append(this.host);
      this.renderer.mount();
      this.wiring.attach();
      this.doc.addEventListener('keydown', this.onKey, true);
      this.win.addEventListener('resize', this.onResize);
      this.win.addEventListener('scroll', this.onViewportChange, { passive: true });
      this.win.visualViewport?.addEventListener('resize', this.onViewportChange);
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
      this.win.removeEventListener('scroll', this.onViewportChange);
      this.win.visualViewport?.removeEventListener('resize', this.onViewportChange);
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      this.renderer.unmount();
      this.host.remove();
    }
  }

  private readonly onResize = (): void => {
    this.renderer.resize();
  };

  /** The visible area may have changed without a window resize (Android toolbar). */
  private readonly onViewportChange = (): void => {
    this.renderer.sync();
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
    if (
      !typing &&
      (event.key === 'Delete' || event.key === 'Backspace') &&
      this.engine.hasSelection
    ) {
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

  /** The pen diagnostics listen only while the bar is on and the setting is on. */
  private syncDiagnostics(): void {
    const wanted = this.active && this.settings.diagnostics;
    if (wanted && !this.diagnostics.running) this.diagnostics.start();
    else if (!wanted && this.diagnostics.running) this.diagnostics.stop();
  }

  private refresh(): void {
    this.syncDiagnostics();
    const mode = this.engine.mode;
    this.host.dataset['penSeen'] = String(this.engine.penSeen);
    this.host.dataset['mode'] = mode;
    this.host.dataset['items'] = String(this.engine.scene.size);
    this.bar.sync(
      this.settings,
      {
        paused: this.engine.paused,
        penSeen: this.engine.penSeen,
        selected: this.engine.hasSelection,
        mode,
      },
      this.engine.history.canUndo,
      this.engine.history.canRedo,
    );
  }
}
