/*
 * Filename: tests/unit/bar.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Bar, type BarActions, type BarState } from '../../src/content/bar';
import { DEFAULT_SETTINGS, PALETTE, type Settings } from '../../src/core/settings';

let root: ShadowRoot;
let actions: { [K in keyof BarActions]: ReturnType<typeof vi.fn> };
let bar: Bar;
const state: BarState = { paused: false, penSeen: false, selected: false, mode: 'penAndFinger' };

function sync(settings: Settings = DEFAULT_SETTINGS, over: Partial<BarState> = {}): void {
  bar.sync(settings, { ...state, ...over }, true, false);
}
const q = (selector: string): HTMLElement => {
  const el = root.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`missing ${selector}`);
  return el;
};
const input = (selector: string): HTMLInputElement => q(selector) as HTMLInputElement;
const button = (label: string): HTMLButtonElement => {
  const found = Array.from(root.querySelectorAll('button')).find(
    (b) => b.title === label || b.textContent === label,
  );
  if (!found) throw new Error(`no button ${label}`);
  return found;
};

beforeEach(() => {
  vi.stubGlobal('browser', {
    i18n: {
      getMessage: (key: string, subs?: string) => (subs ? `${key}:${subs}` : key),
    },
  });
  document.body.innerHTML = '<div id="h"></div>';
  root = (document.getElementById('h') as HTMLElement).attachShadow({ mode: 'open' });
  actions = {
    update: vi.fn(),
    undo: vi.fn(),
    redo: vi.fn(),
    clear: vi.fn(),
    deleteSelected: vi.fn(),
    screenshot: vi.fn(),
    forgetPage: vi.fn(),
    togglePause: vi.fn(),
    close: vi.fn(),
  };
  bar = new Bar(document, root, actions as unknown as BarActions);
  sync();
});

describe('Bar', () => {
  it('uses one SVG icon set: every icon button holds an svg and no text glyph (FR-20)', () => {
    for (const b of root.querySelectorAll('button:not(.sw)')) {
      if (b.hasAttribute('aria-label') && !b.classList.contains('sw')) {
        expect(b.querySelector('svg'), b.getAttribute('aria-label') ?? '').not.toBeNull();
        expect(b.textContent).toBe('');
      }
    }
  });

  it('gives the eraser, the delete-selected and the clear-all buttons different icons (FR-21)', () => {
    const shape = (label: string): string => button(label).querySelector('svg')?.innerHTML ?? '';
    const shapes = [shape('tool_eraser'), shape('action_delete'), shape('action_clear')];
    expect(new Set(shapes).size).toBe(3);
  });

  it('has a single capture button that offers the visible area or the whole page (FR-30)', () => {
    const menu = q('.shots');
    const camera = button('action_shot');
    expect(menu.hidden).toBe(true);
    for (const [label, kind] of [
      ['action_shot_visible', 'visible'],
      ['action_shot_full', 'full'],
    ]) {
      camera.click();
      expect(menu.hidden).toBe(false);
      expect(camera.getAttribute('aria-expanded')).toBe('true');
      button(label as string).click();
      expect(actions.screenshot).toHaveBeenLastCalledWith(kind);
      expect(menu.hidden).toBe(true);
    }
  });

  it('closes the capture menu by the camera, another button, a press outside or Escape', () => {
    const menu = q('.shots');
    const camera = button('action_shot');
    const closed = (act: () => void): void => {
      camera.click();
      act();
      expect(menu.hidden).toBe(true);
    };
    closed(() => {
      camera.click();
    });
    closed(() => {
      button('action_undo').click();
    });
    closed(() => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    closed(() => {
      expect(bar.closePanel()).toBe(true);
    });
    camera.click();
    menu.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    expect(menu.hidden).toBe(false);
    expect(actions.screenshot).not.toHaveBeenCalled();
  });

  it('shows a short hint when a tool or action button is pressed (FR-23)', () => {
    button('tool_select').click();
    expect(q('.toast').textContent).toBe('hint_tool_select');
    button('action_clear').click();
    expect(q('.toast').textContent).toBe('hint_clear');
    button('action_undo').click();
    expect(q('.toast').textContent).toBe('action_undo');
  });

  it('toggles the eraser: pressing it again goes back to the tool used before', () => {
    sync({ ...DEFAULT_SETTINGS, tool: 'rect' });
    sync({ ...DEFAULT_SETTINGS, tool: 'eraser' });
    button('tool_eraser').click();
    expect(actions.update).toHaveBeenLastCalledWith({ tool: 'rect' });
    sync({ ...DEFAULT_SETTINGS, tool: 'rect' });
    button('tool_eraser').click();
    expect(actions.update).toHaveBeenLastCalledWith({ tool: 'eraser' });
  });

  it('explains the hand button according to its new state (FR-23)', () => {
    button('action_pause').click();
    expect(actions.togglePause).toHaveBeenCalled();
    // The fake does not toggle, so the hint is the "off" one until the state is synced.
    sync(DEFAULT_SETTINGS, { paused: true });
    button('action_pause').click();
    expect(q('.toast').textContent).toBe('hint_pause_on');
  });

  it('labels every button and gives the toolbar a role (FR-2, NFR-7)', () => {
    expect(q('[role=toolbar]').getAttribute('aria-label')).toBe('bar_label');
    for (const b of root.querySelectorAll('button')) {
      const name = b.getAttribute('aria-label') ?? b.textContent;
      expect(name).toBeTruthy();
      if (b.hasAttribute('aria-label')) expect(b.title).toBe(name);
    }
  });

  it('selects a tool and shows the active one as pressed', () => {
    button('tool_rect').click();
    expect(actions.update).toHaveBeenCalledWith({ tool: 'rect' });
    expect(button('tool_pen').getAttribute('aria-pressed')).toBe('true');
    sync({ ...DEFAULT_SETTINGS, tool: 'rect' });
    expect(button('tool_rect').getAttribute('aria-pressed')).toBe('true');
    expect(button('tool_pen').getAttribute('aria-pressed')).toBe('false');
  });

  it('changes the color of the current tool group only', () => {
    const color = PALETTE[1] ?? '';
    button(`color_named:${color}`).click();
    expect(actions.update).toHaveBeenCalledWith({
      colors: { ...DEFAULT_SETTINGS.colors, pen: color },
    });
    sync({ ...DEFAULT_SETTINGS, tool: 'highlighter' });
    button(`color_named:${color}`).click();
    expect(actions.update).toHaveBeenLastCalledWith({
      colors: { ...DEFAULT_SETTINGS.colors, highlighter: color },
    });
  });

  it('accepts any color from the custom picker (FR-20)', () => {
    const picker = input('input[type=color]');
    picker.value = '#123abc';
    picker.dispatchEvent(new Event('input'));
    expect(actions.update).toHaveBeenCalledWith({
      colors: { ...DEFAULT_SETTINGS.colors, pen: '#123abc' },
    });
  });

  it.each([
    ['set_width', '9', { widths: { ...DEFAULT_SETTINGS.widths, pen: 9 } }],
    ['set_glow', '12', { glow: 12 }],
    ['set_alpha', '50', { alphas: { ...DEFAULT_SETTINGS.alphas, pen: 0.5 } }],
    ['set_seconds', '7', { seconds: 7 }],
  ])('sends the %s slider value', (label, value, expected) => {
    const slider = input(`input[aria-label="${label}"]`);
    slider.value = value;
    slider.dispatchEvent(new Event('input'));
    expect(actions.update).toHaveBeenCalledWith(expected);
  });

  it('reflects the settings in the sliders and disables what does not apply', () => {
    sync({ ...DEFAULT_SETTINGS, tool: 'highlighter', temporary: false });
    expect(input('input[aria-label="set_width"]').value).toBe('18');
    expect(input('input[aria-label="set_alpha"]').value).toBe('40');
    expect(input('input[aria-label="set_glow"]').disabled).toBe(true);
    expect(input('input[aria-label="set_seconds"]').disabled).toBe(true);
    sync({ ...DEFAULT_SETTINGS, temporary: true });
    expect(input('input[aria-label="set_seconds"]').disabled).toBe(false);
  });

  it('sends the input mode, the thin-touch contingency and the temporary switch', () => {
    const select = q('select') as HTMLSelectElement;
    select.value = 'penOnly';
    select.dispatchEvent(new Event('change'));
    expect(actions.update).toHaveBeenCalledWith({ inputMode: 'penOnly' });
    const [temporary, force] = Array.from(
      root.querySelectorAll<HTMLInputElement>('input[type=checkbox]'),
    );
    if (!temporary || !force) throw new Error('fixture');
    temporary.checked = true;
    temporary.dispatchEvent(new Event('change'));
    expect(actions.update).toHaveBeenCalledWith({ temporary: true });
    force.checked = true;
    force.dispatchEvent(new Event('change'));
    expect(actions.update).toHaveBeenCalledWith({ forcePen: true });
  });

  it('runs the actions and shows the pause and undo state', () => {
    button('action_undo').click();
    button('action_redo').click();
    button('action_clear').click();
    button('action_pause').click();
    button('bar_close').click();
    expect(actions.undo).toHaveBeenCalled();
    expect(actions.clear).toHaveBeenCalled();
    expect(actions.togglePause).toHaveBeenCalled();
    expect(actions.close).toHaveBeenCalled();
    expect(button('action_undo').disabled).toBe(false);
    expect(button('action_redo').disabled).toBe(true);
    sync(DEFAULT_SETTINGS, { paused: true });
    expect(button('action_pause').getAttribute('aria-pressed')).toBe('true');
  });

  it('shows whether a pen was detected (FR-18)', () => {
    expect(q('.pen').textContent).toBe('pen_none');
    sync(DEFAULT_SETTINGS, { penSeen: true });
    expect(q('.pen').textContent).toBe('pen_detected');
  });

  it('opens and closes the settings panel, and minimizes the bar', () => {
    const panel = q('.panel');
    expect(panel.hidden).toBe(true);
    button('action_settings').click();
    expect(panel.hidden).toBe(false);
    expect(bar.closePanel()).toBe(true);
    expect(bar.closePanel()).toBe(false);
    button('action_settings').click();
    button('action_minimize').click();
    expect(panel.hidden).toBe(true);
    expect(q('.grp').hidden).toBe(true);
    button('action_expand').click();
    expect(q('.grp').hidden).toBe(false);
  });

  it('shows the delete button only while a shape is selected', () => {
    expect(button('action_delete').hidden).toBe(true);
    sync(DEFAULT_SETTINGS, { selected: true });
    expect(button('action_delete').hidden).toBe(false);
    button('action_delete').click();
    expect(actions.deleteSelected).toHaveBeenCalled();
  });

  it('offers the select tool', () => {
    button('tool_select').click();
    expect(actions.update).toHaveBeenCalledWith({ tool: 'select' });
  });

  it('sends the save switch', () => {
    const boxes = Array.from(root.querySelectorAll<HTMLInputElement>('input[type=checkbox]'));
    const save = boxes[2];
    if (!save) throw new Error('fixture');
    save.checked = true;
    save.dispatchEvent(new Event('change'));
    expect(actions.update).toHaveBeenCalledWith({ saveEnabled: true });
    sync({ ...DEFAULT_SETTINGS, saveEnabled: true });
    expect(save.checked).toBe(true);
  });

  it('needs two presses to forget the saved page, and the second one must come in time', () => {
    vi.useFakeTimers();
    const forget = button('forget_page');
    forget.click();
    expect(actions.forgetPage).not.toHaveBeenCalled();
    expect(forget.textContent).toBe('forget_page_confirm');
    forget.click();
    expect(actions.forgetPage).toHaveBeenCalledTimes(1);
    expect(forget.textContent).toBe('forget_page');
    forget.click();
    vi.advanceTimersByTime(4100);
    expect(forget.textContent).toBe('forget_page');
    forget.click();
    expect(actions.forgetPage).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('shows and hides a toast', () => {
    vi.useFakeTimers();
    bar.toast('hello');
    const toast = q('.toast');
    expect(toast.hidden).toBe(false);
    expect(toast.textContent).toBe('hello');
    vi.advanceTimersByTime(2300);
    expect(toast.hidden).toBe(true);
    bar.toast('bad', true);
    expect(toast.classList.contains('error')).toBe(true);
    vi.advanceTimersByTime(2300);
    expect(toast.hidden).toBe(false);
    vi.advanceTimersByTime(3000);
    expect(toast.hidden).toBe(true);
    vi.useRealTimers();
  });
});
