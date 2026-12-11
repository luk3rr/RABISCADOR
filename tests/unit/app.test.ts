/*
 * Filename: tests/unit/overlay.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/content/app';
import { DEFAULT_SETTINGS, type Settings } from '../../src/core/settings';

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

  it('keeps a change made before the stored settings arrived', async () => {
    const store = {
      load: () => Promise.resolve({ ...DEFAULT_SETTINGS, glow: 11, tool: 'rect' as const }),
      save: () => Promise.resolve(),
    };
    const app = new App(document, window, store);
    created.push(app);
    app.toggle();
    app.setSettings({ glow: 2 });
    await vi.waitFor(() => {
      expect(app.getSettings().tool).toBe('rect');
    });
    expect(app.getSettings().glow).toBe(2);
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
