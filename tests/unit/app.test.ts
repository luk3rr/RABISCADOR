/*
 * Filename: tests/unit/overlay.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/content/app';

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
