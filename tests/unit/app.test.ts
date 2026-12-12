/*
 * Filename: tests/unit/overlay.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/content/app';
import { DEFAULT_SETTINGS, type Settings } from '../../src/core/settings';
import { PageRepository, type StorageArea } from '../../src/storage/repository';

function pointer(type: string, init: PointerEventInit & { pointerType: string }): PointerEvent {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    isPrimary: true,
    ...init,
  });
}

const created: App[] = [];

/** Creates an overlay that is turned off after the test, since listeners live on the document. */
function makeOverlay(): App {
  const overlay = new App(document, window);
  created.push(overlay);
  return overlay;
}

afterEach(() => {
  for (const overlay of created.splice(0)) if (overlay.isActive()) overlay.toggle();
});

beforeEach(() => {
  vi.stubGlobal('browser', { i18n: { getMessage: (key: string) => key } });
  document.documentElement.innerHTML = '<head></head><body><p>text</p></body>';
  document.documentElement.removeAttribute('style');
});

describe('App (input wiring)', () => {
  it('adds the canvas and the host when turned on and removes them when turned off', () => {
    const overlay = makeOverlay();
    expect(overlay.toggle()).toBe(true);
    expect(document.querySelector('canvas')).not.toBeNull();
    expect(document.getElementById('rabiscador-host')).not.toBeNull();
    expect(overlay.toggle()).toBe(false);
    expect(document.querySelector('canvas')).toBeNull();
    expect(document.getElementById('rabiscador-host')).toBeNull();
  });

  it('tells the background when it turns on or off, and activate() is idempotent (FR-26)', () => {
    const overlay = makeOverlay();
    const changes: boolean[] = [];
    overlay.onActiveChange = (active) => changes.push(active);
    overlay.activate();
    overlay.activate();
    expect(overlay.isActive()).toBe(true);
    overlay.toggle();
    expect(overlay.isActive()).toBe(false);
    expect(changes).toEqual([true, false]);
  });

  it('records the pointer type of the last input for pen, touch and mouse', () => {
    const overlay = makeOverlay();
    overlay.toggle();
    const host = document.getElementById('rabiscador-host');
    for (const pointerType of ['pen', 'touch', 'mouse']) {
      document.body.dispatchEvent(pointer('pointerdown', { pointerType, clientX: 5, clientY: 5 }));
      document.body.dispatchEvent(pointer('pointerup', { pointerType }));
      expect(host?.dataset['lastPointerType']).toBe(pointerType);
    }
  });

  it('prevents the default of a moving stroke so the page does not scroll', () => {
    const overlay = makeOverlay();
    overlay.toggle();
    const down = pointer('pointerdown', { pointerType: 'pen', clientX: 1, clientY: 1 });
    document.body.dispatchEvent(down);
    // The press itself stays unprevented so a tap still clicks; only the stroke holds the page.
    expect(down.defaultPrevented).toBe(false);
    const move = pointer('pointermove', { pointerType: 'pen', clientX: 9, clientY: 9 });
    document.body.dispatchEvent(move);
    expect(move.defaultPrevented).toBe(true);
  });

  it('stops listening once turned off', () => {
    const overlay = makeOverlay();
    overlay.toggle();
    overlay.toggle();
    const down = pointer('pointerdown', { pointerType: 'pen', clientX: 1, clientY: 1 });
    document.body.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(false);
    expect(document.documentElement.style.touchAction).toBe('');
  });
});

describe('App (settings and keyboard)', () => {
  it('remembers settings through the store and restores them when turned on', async () => {
    const saved: Settings[] = [];
    const store = {
      load: () => Promise.resolve({ ...DEFAULT_SETTINGS, glow: 11 }),
      save: (settings: Settings) => {
        saved.push(settings);
        return Promise.resolve();
      },
    };
    const app = new App(document, window, store);
    created.push(app);
    app.toggle();
    await vi.waitFor(() => {
      expect(app.getSettings().glow).toBe(11);
    });
    app.setSettings({ glow: 4 });
    expect(app.getSettings().glow).toBe(4);
    expect(saved.at(-1)?.glow).toBe(4);
  });

  it('keeps a change made before the stored settings arrived, and remembers it', async () => {
    const saves: Settings[] = [];
    const store = {
      load: () => Promise.resolve({ ...DEFAULT_SETTINGS, glow: 11, tool: 'rect' as const }),
      save: (settings: Settings) => {
        saves.push(settings);
        return Promise.resolve();
      },
    };
    const app = new App(document, window, store);
    created.push(app);
    app.toggle();
    app.setSettings({ glow: 2 });
    await vi.waitFor(() => {
      expect(app.getSettings().tool).toBe('rect');
    });
    expect(app.getSettings().glow).toBe(2);
    expect(saves.at(-1)?.glow).toBe(2);
  });

  it('keeps the defaults when the stored settings cannot be read', async () => {
    const store = {
      load: () => Promise.reject(new Error('broken')),
      save: () => Promise.resolve(),
    };
    const app = new App(document, window, store);
    created.push(app);
    app.toggle();
    await Promise.resolve();
    expect(app.getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('undoes and redoes with the keyboard and ignores typing in fields', () => {
    const app = makeOverlay();
    app.toggle();
    document.body.dispatchEvent(
      pointer('pointerdown', { pointerType: 'pen', clientX: 5, clientY: 5 }),
    );
    document.body.dispatchEvent(
      pointer('pointermove', { pointerType: 'pen', clientX: 60, clientY: 60 }),
    );
    document.body.dispatchEvent(pointer('pointerup', { pointerType: 'pen' }));
    expect(app.engine.scene.size).toBe(1);
    const key = (init: KeyboardEventInit, target: Element = document.body): void => {
      target.dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
      );
    };
    const input = document.createElement('input');
    document.body.append(input);
    key({ key: 'z', ctrlKey: true }, input);
    expect(app.engine.scene.size).toBe(1);
    key({ key: 'z', ctrlKey: true });
    expect(app.engine.scene.size).toBe(0);
    key({ key: 'z', ctrlKey: true, shiftKey: true });
    expect(app.engine.scene.size).toBe(1);
  });

  it('swallows the click after a stroke, but not the one of its own download link', () => {
    const app = makeOverlay();
    app.toggle();
    document.body.dispatchEvent(
      pointer('pointerdown', { pointerType: 'pen', clientX: 5, clientY: 5 }),
    );
    document.body.dispatchEvent(
      pointer('pointermove', { pointerType: 'pen', clientX: 60, clientY: 60 }),
    );
    document.body.dispatchEvent(pointer('pointerup', { pointerType: 'pen' }));
    const page = new MouseEvent('click', { bubbles: true, cancelable: true });
    document.body.dispatchEvent(page);
    expect(page.defaultPrevented).toBe(true);
    const link = document.createElement('a');
    link.setAttribute('data-rabiscador', 'download');
    document.body.append(link);
    const own = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(own);
    expect(own.defaultPrevented).toBe(false);
  });
});

describe('App (saving and restoring, FR-13, FR-14)', () => {
  const saved = new Map<string, unknown>();
  const area: StorageArea = {
    get: (keys) =>
      Promise.resolve(
        Object.fromEntries(
          (Array.isArray(keys) ? keys : [keys])
            .filter((k) => saved.has(k))
            .map((k) => [k, saved.get(k)]),
        ),
      ),
    set: (items) => {
      for (const [k, v] of Object.entries(items)) saved.set(k, structuredClone(v));
      return Promise.resolve();
    },
    remove: (keys) => {
      for (const k of Array.isArray(keys) ? keys : [keys]) saved.delete(k);
      return Promise.resolve();
    },
  };
  const memoryStore = {
    load: () => Promise.resolve({ ...DEFAULT_SETTINGS, saveEnabled: true }),
    save: () => Promise.resolve(),
  };
  const pageStorageKey = (): string =>
    `page:${location.origin}${location.pathname}${location.search}`;

  function draw(): void {
    document.body.dispatchEvent(
      pointer('pointerdown', { pointerType: 'pen', clientX: 5, clientY: 5 }),
    );
    document.body.dispatchEvent(
      pointer('pointermove', { pointerType: 'pen', clientX: 90, clientY: 60 }),
    );
    document.body.dispatchEvent(pointer('pointerup', { pointerType: 'pen' }));
  }

  beforeEach(() => {
    saved.clear();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function make(): App {
    const app = new App(document, window, memoryStore, undefined, new PageRepository(area));
    created.push(app);
    return app;
  }

  it('saves the drawings a moment after they change, and not before', async () => {
    const app = make();
    app.toggle();
    await vi.advanceTimersByTimeAsync(0);
    draw();
    expect(saved.has(pageStorageKey())).toBe(false);
    await vi.advanceTimersByTimeAsync(900);
    expect(saved.has(pageStorageKey())).toBe(true);
  });

  it('does not save while "save this page" is off', async () => {
    const app = new App(
      document,
      window,
      { load: () => Promise.resolve(DEFAULT_SETTINGS), save: () => Promise.resolve() },
      undefined,
      new PageRepository(area),
    );
    created.push(app);
    app.toggle();
    await vi.advanceTimersByTimeAsync(0);
    draw();
    await vi.advanceTimersByTimeAsync(2000);
    expect(saved.size).toBe(0);
  });

  it('brings the saved drawings back when turned on again', async () => {
    const first = make();
    first.toggle();
    await vi.advanceTimersByTimeAsync(0);
    draw();
    await vi.advanceTimersByTimeAsync(900);
    first.toggle();
    const second = make();
    second.toggle();
    await vi.advanceTimersByTimeAsync(0);
    expect(second.engine.scene.size).toBe(1);
  });

  it('shows saved drawings without the bar in restore mode, and only when there are some', async () => {
    const first = make();
    first.toggle();
    await vi.advanceTimersByTimeAsync(0);
    draw();
    await vi.advanceTimersByTimeAsync(900);
    first.toggle();
    expect(await make().showRestored()).toBe(true);
    expect(document.querySelectorAll('canvas').length).toBeGreaterThan(0);
    expect(document.getElementById('rabiscador-host')).toBeNull();
    saved.clear();
    document.documentElement.innerHTML = '<head></head><body></body>';
    expect(await make().showRestored()).toBe(false);
  });

  it('forgets the saved copy of the page and turns saving off', async () => {
    const app = make();
    app.toggle();
    await vi.advanceTimersByTimeAsync(0);
    draw();
    await vi.advanceTimersByTimeAsync(900);
    expect(saved.has(pageStorageKey())).toBe(true);
    await app.forgetPage();
    expect(saved.has(pageStorageKey())).toBe(false);
    expect(app.getSettings().saveEnabled).toBe(false);
  });

  it('tells the user when the limit is reached', async () => {
    const app = new App(
      document,
      window,
      memoryStore,
      undefined,
      new PageRepository(area, () => 1, 10),
    );
    created.push(app);
    app.toggle();
    await vi.advanceTimersByTimeAsync(0);
    draw();
    await vi.advanceTimersByTimeAsync(900);
    expect(saved.size).toBe(0);
    const toast = document
      .getElementById('rabiscador-host')
      ?.shadowRoot?.querySelector<HTMLElement>('.toast');
    expect(toast?.textContent).toBe('save_quota');
  });

  it('turning "save" on later loads the saved drawings and saves the new ones', async () => {
    saved.set('settings', {});
    const old = make();
    old.toggle();
    await vi.advanceTimersByTimeAsync(0);
    draw();
    await vi.advanceTimersByTimeAsync(900);
    old.toggle();
    const app = new App(
      document,
      window,
      { load: () => Promise.resolve(DEFAULT_SETTINGS), save: () => Promise.resolve() },
      undefined,
      new PageRepository(area),
    );
    created.push(app);
    app.toggle();
    await vi.advanceTimersByTimeAsync(0);
    expect(app.engine.scene.size).toBe(0);
    app.setSettings({ saveEnabled: true });
    await vi.advanceTimersByTimeAsync(0);
    expect(app.engine.scene.size).toBe(1);
  });

  it('saves a stroke drawn before the saved page had been read', async () => {
    let release: () => void = () => undefined;
    const slow = {
      load: () =>
        new Promise<Settings>((resolve) => {
          release = () => {
            resolve({ ...DEFAULT_SETTINGS, saveEnabled: true });
          };
        }),
      save: () => Promise.resolve(),
    };
    const app = new App(document, window, slow, undefined, new PageRepository(area));
    created.push(app);
    app.toggle();
    draw();
    await vi.advanceTimersByTimeAsync(900);
    expect(saved.size).toBe(0);
    release();
    await vi.advanceTimersByTimeAsync(900);
    expect(saved.has(pageStorageKey())).toBe(true);
  });
});
