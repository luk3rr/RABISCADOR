/*
 * Filename: src/content/bar.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { LIMITS, PALETTE, styleGroup, type Settings } from '../core/settings';
import type { InputModeSetting } from '../core/input';
import type { Tool } from '../core/types';
import { t } from '../shared/i18n';
import { icon, type IconName } from './icons';
import type { ScreenshotKind } from './screenshot';

/** What the bar can ask the application to do. */
export interface BarActions {
  update(partial: Partial<Settings>): void;
  undo(): void;
  redo(): void;
  clear(): void;
  deleteSelected(): void;
  screenshot(kind: ScreenshotKind): void;
  forgetPage(): void;
  togglePause(): void;
  close(): void;
}

/** Runtime state shown by the bar that is not a stored setting. */
export interface BarState {
  readonly paused: boolean;
  readonly penSeen: boolean;
  /** A shape is selected, so the delete button applies. */
  readonly selected: boolean;
  readonly mode: 'penOnly' | 'penAndFinger';
}

const TOOLS: readonly { tool: Tool; icon: IconName }[] = [
  { tool: 'pen', icon: 'pen' },
  { tool: 'highlighter', icon: 'highlighter' },
  { tool: 'rect', icon: 'rect' },
  { tool: 'ellipse', icon: 'ellipse' },
  { tool: 'triangle', icon: 'triangle' },
  { tool: 'eraser', icon: 'eraser' },
  { tool: 'select', icon: 'select' },
];

const MODES: readonly InputModeSetting[] = ['auto', 'penOnly', 'penAndFinger'];

/**
 * Adds the stylesheet to the shadow root. A constructable stylesheet is used first because a
 * strict page CSP (`style-src` without `unsafe-inline`) blocks `<style>` elements; the element is
 * the fallback where adoptedStyleSheets is not available.
 */
function applyStyle(root: ShadowRoot, d: Document, css: string): void {
  const view = d.defaultView;
  try {
    if (view && 'adoptedStyleSheets' in root) {
      const sheet = new (
        view as unknown as { CSSStyleSheet: new () => CSSStyleSheet }
      ).CSSStyleSheet();
      sheet.replaceSync(css);
      root.adoptedStyleSheets = [sheet];
      return;
    }
  } catch {
    // fall through to the element
  }
  root.append(make(d, 'style', {}, css));
}

const STYLE = `
:host { all: initial; }
* { box-sizing: border-box; }
.bar, .panel, .shots {
  --bg: rgba(255,255,255,0.97); --fg: #1d1d1f; --line: #c9c9ce; --on: #1e63d6; --onfg: #fff;
  font: 14px system-ui, sans-serif; color: var(--fg); background: var(--bg);
  position: fixed; left: 0; right: 0; z-index: 2147483647;
}
@media (prefers-color-scheme: dark) {
  .bar, .panel, .shots { --bg: rgba(32,33,36,0.97); --fg: #f1f1f3; --line: #55565c; --on: #7aa7ff; --onfg: #101114; }
}
.bar { bottom: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
  padding: 6px 8px; border-top: 1px solid var(--line); box-shadow: 0 -2px 10px rgba(0,0,0,.2); }
.bar.min { right: auto; border-radius: 0 12px 0 0; padding: 4px; }
.panel { bottom: 58px; left: 8px; right: 8px; max-width: 460px; padding: 10px 12px;
  border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 2px 12px rgba(0,0,0,.3);
  display: grid; gap: 8px; }
.shots { bottom: 58px; left: 8px; padding: 8px; border: 1px solid var(--line); border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0,0,0,.3); display: grid; gap: 6px; right: auto; }
.shots button { padding: 0 14px; font-size: 14px; text-align: left; }
.panel[hidden], .shots[hidden], .bar [hidden] { display: none; }
svg { display: block; margin: auto; pointer-events: none; }
button { min-width: 40px; min-height: 40px; border: 1px solid var(--line); border-radius: 8px;
  background: transparent; color: inherit; font: inherit; font-size: 18px; cursor: pointer; }
button[aria-pressed="true"] { background: var(--on); color: var(--onfg); border-color: var(--on); }
button:disabled { opacity: .4; }
button:focus-visible, input:focus-visible, select:focus-visible { outline: 3px solid var(--on); outline-offset: 2px; }
.sw { width: 40px; height: 40px; padding: 0; border-radius: 50%; border-width: 3px; }
.sw[aria-pressed="true"] { border-color: var(--fg); background-clip: padding-box; }
.grp { display: flex; gap: 4px; align-items: center; }
.sep { flex: 1; }
label { display: grid; grid-template-columns: 9em 1fr 3em; gap: 8px; align-items: center; }
label.plain { grid-template-columns: 1fr auto; }
input[type=range] { width: 100%; min-height: 32px; }
input[type=color] { width: 40px; height: 40px; padding: 0; border: 1px solid var(--line); border-radius: 8px; background: none; }
select { min-height: 36px; font: inherit; }
.pen { font-size: 12px; opacity: .8; flex: 0 1 auto; min-width: 3em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.toast { position: fixed; left: 50%; bottom: 70px; transform: translateX(-50%); z-index: 2147483647;
  max-width: 90vw; padding: 10px 16px; border-radius: 10px; background: #202124; color: #fff;
  font: 14px system-ui, sans-serif; box-shadow: 0 2px 10px rgba(0,0,0,.4); }
.diag { position: fixed; left: 8px; top: 8px; z-index: 2147483647; margin: 0; max-width: 92vw;
  padding: 8px 10px; border-radius: 8px; background: rgba(0,0,0,.82); color: #9fe870;
  font: 11px/1.3 ui-monospace, monospace; white-space: pre-wrap; pointer-events: none; }
.diag[hidden] { display: none; }
.toast.error { background: #b3261e; }
.toast[hidden] { display: none; }
`;

function make<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  props: Partial<Record<string, string>> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value !== undefined) node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}

/** The bottom toolbar and its settings panel, inside a shadow root (so the page cannot reach it). */
export class Bar {
  private readonly bar: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly shotMenu: HTMLElement;
  private readonly shotBtn: HTMLButtonElement;
  private readonly toolButtons = new Map<Tool, HTMLButtonElement>();
  private readonly swatches = new Map<string, HTMLButtonElement>();
  private readonly custom: HTMLInputElement;
  private readonly undoBtn: HTMLButtonElement;
  private readonly redoBtn: HTMLButtonElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly deleteBtn: HTMLButtonElement;
  private readonly minBtn: HTMLButtonElement;
  private readonly settingsBtn: HTMLButtonElement;
  private readonly penNote: HTMLElement;
  private readonly sliders = new Map<string, { input: HTMLInputElement; out: HTMLElement }>();
  private readonly temporary: HTMLInputElement;
  private readonly modeSelect: HTMLSelectElement;
  private readonly forcePen: HTMLInputElement;
  private readonly diagBox: HTMLInputElement;
  private readonly diagPanel: HTMLElement;
  private readonly saveBox: HTMLInputElement;
  private readonly forgetBtn: HTMLButtonElement;
  private readonly toolsAndMore: HTMLElement[] = [];
  private minimized = false;
  /** The tool to go back to when the eraser button is pressed again. */
  private toolBeforeEraser: Tool = 'pen';
  private readonly toastBox: HTMLElement;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly doc: Document,
    root: ShadowRoot,
    private readonly actions: BarActions,
  ) {
    const d = doc;
    // Every button names itself in a short toast when pressed: a tablet has no tooltips. `hint`
    // is a message key (or a function giving one) for buttons that need more than their label.
    const button = (
      label: string,
      glyph: IconName | '',
      onClick: () => void,
      hint?: string | (() => string) | false,
    ): HTMLButtonElement => {
      const b = make(d, 'button', { type: 'button', title: label, 'aria-label': label });
      if (glyph) b.append(icon(d, glyph));
      b.addEventListener('click', () => {
        if (glyph !== 'camera') this.closeShotMenu();
        onClick();
        if (hint !== false) this.toast(typeof hint === 'function' ? hint() : (hint ?? label));
      });
      return b;
    };

    const tools = make(d, 'div', { class: 'grp', role: 'group', 'aria-label': t('bar_label') });
    for (const { tool, icon: glyph } of TOOLS) {
      const b = button(
        t(`tool_${tool}`),
        glyph,
        () => {
          // The eraser toggles: pressing it again returns to the tool used before (the S Pen
          // button cannot be read in Firefox, so this is the quick way back and forth).
          if (tool === 'eraser' && this.current().tool === 'eraser') {
            actions.update({ tool: this.toolBeforeEraser });
          } else actions.update({ tool });
        },
        tool === 'eraser'
          ? () => t(this.current().tool === 'eraser' ? 'hint_tool_eraser' : 'hint_eraser_off')
          : t(`hint_tool_${tool}`),
      );
      b.setAttribute('aria-pressed', 'false');
      this.toolButtons.set(tool, b);
      tools.append(b);
    }

    const colors = make(d, 'div', { class: 'grp' });
    for (const color of PALETTE) {
      const b = button(
        t('color_named', color),
        '',
        () => {
          this.setColor(color);
        },
        false,
      );
      b.classList.add('sw');
      b.style.background = color;
      b.setAttribute('aria-pressed', 'false');
      this.swatches.set(color, b);
      colors.append(b);
    }
    this.custom = make(d, 'input', {
      type: 'color',
      title: t('color_custom'),
      'aria-label': t('color_custom'),
    });
    this.custom.addEventListener('input', () => {
      this.setColor(this.custom.value);
    });
    colors.append(this.custom);

    this.undoBtn = button(t('action_undo'), 'undo', () => {
      actions.undo();
    });
    this.redoBtn = button(t('action_redo'), 'redo', () => {
      actions.redo();
    });
    const clearBtn = button(
      t('action_clear'),
      'clear',
      () => {
        actions.clear();
      },
      t('hint_clear'),
    );
    this.deleteBtn = button(
      t('action_delete'),
      'deleteSelected',
      () => {
        actions.deleteSelected();
      },
      false,
    );
    this.deleteBtn.hidden = true;
    this.shotBtn = button(
      t('action_shot'),
      'camera',
      () => {
        this.closePanel(true);
        this.shotMenu.hidden = !this.shotMenu.hidden;
        this.shotBtn.setAttribute('aria-expanded', String(!this.shotMenu.hidden));
      },
      false,
    );
    this.shotBtn.setAttribute('aria-haspopup', 'menu');
    this.shotBtn.setAttribute('aria-expanded', 'false');
    this.shotMenu = make(d, 'div', { class: 'shots', role: 'menu', hidden: '' });
    for (const kind of ['visible', 'full'] as const) {
      const item = make(
        d,
        'button',
        { type: 'button', role: 'menuitem' },
        t(`action_shot_${kind}`),
      );
      item.addEventListener('click', () => {
        this.closeShotMenu();
        actions.screenshot(kind);
      });
      this.shotMenu.append(item);
    }
    // A press anywhere else (the page, another button) closes the menu.
    d.addEventListener(
      'pointerdown',
      (event) => {
        const path = event.composedPath();
        if (!path.includes(this.shotMenu) && !path.includes(this.shotBtn)) this.closeShotMenu();
      },
      true,
    );
    this.pauseBtn = button(
      t('action_pause'),
      'pause',
      () => {
        actions.togglePause();
      },
      () =>
        t(
          this.pauseBtn.getAttribute('aria-pressed') === 'true'
            ? 'hint_pause_on'
            : 'hint_pause_off',
        ),
    );
    this.pauseBtn.setAttribute('aria-pressed', 'false');
    this.settingsBtn = button(
      t('action_settings'),
      'settings',
      () => {
        this.panel.hidden = !this.panel.hidden;
        this.settingsBtn.setAttribute('aria-pressed', String(!this.panel.hidden));
      },
      false,
    );
    this.settingsBtn.setAttribute('aria-pressed', 'false');
    this.minBtn = button(
      t('action_minimize'),
      'collapse',
      () => {
        this.setMinimized(!this.minimized);
      },
      false,
    );
    const closeBtn = button(
      t('bar_close'),
      'close',
      () => {
        actions.close();
      },
      false,
    );
    this.penNote = make(d, 'span', { class: 'pen', role: 'status' });

    const actionGroup = make(
      d,
      'div',
      { class: 'grp' },
      this.undoBtn,
      this.redoBtn,
      this.deleteBtn,
      clearBtn,
      this.pauseBtn,
      this.shotBtn,
      this.settingsBtn,
    );
    this.toolsAndMore.push(tools, colors, actionGroup, this.penNote);
    this.bar = make(
      d,
      'div',
      { class: 'bar', role: 'toolbar', 'aria-label': t('bar_label') },
      tools,
      colors,
      actionGroup,
      this.penNote,
      make(d, 'span', { class: 'sep' }),
      this.minBtn,
      closeBtn,
    );

    this.panel = make(d, 'div', { class: 'panel', hidden: '' });
    this.addSlider('width', t('set_width'), LIMITS.width.min, LIMITS.width.max, 1);
    this.addSlider('glow', t('set_glow'), LIMITS.glow.min, LIMITS.glow.max, 1);
    this.addSlider('alpha', t('set_alpha'), LIMITS.alpha.min * 100, LIMITS.alpha.max * 100, 5);
    this.temporary = make(d, 'input', { type: 'checkbox' });
    this.temporary.addEventListener('change', () => {
      actions.update({ temporary: this.temporary.checked });
    });
    this.panel.append(make(d, 'label', { class: 'plain' }, t('set_temporary'), this.temporary));
    this.addSlider('seconds', t('set_seconds'), LIMITS.seconds.min, LIMITS.seconds.max, 1);
    this.modeSelect = make(d, 'select');
    for (const mode of MODES) {
      this.modeSelect.append(make(d, 'option', { value: mode }, t(`mode_${mode}`)));
    }
    this.modeSelect.addEventListener('change', () => {
      actions.update({ inputMode: this.modeSelect.value as InputModeSetting });
    });
    this.panel.append(make(d, 'label', { class: 'plain' }, t('set_mode'), this.modeSelect));
    this.forcePen = make(d, 'input', { type: 'checkbox' });
    this.forcePen.addEventListener('change', () => {
      actions.update({ forcePen: this.forcePen.checked });
    });
    this.panel.append(make(d, 'label', { class: 'plain' }, t('set_forcepen'), this.forcePen));

    this.toastBox = make(d, 'div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
    this.toastBox.hidden = true;
    this.saveBox = make(d, 'input', { type: 'checkbox' });
    this.saveBox.addEventListener('change', () => {
      actions.update({ saveEnabled: this.saveBox.checked });
    });
    this.panel.append(make(d, 'label', { class: 'plain' }, t('set_save'), this.saveBox));
    this.diagBox = make(d, 'input', { type: 'checkbox' });
    this.diagBox.addEventListener('change', () => {
      actions.update({ diagnostics: this.diagBox.checked });
    });
    this.panel.append(make(d, 'label', { class: 'plain' }, t('set_diagnostics'), this.diagBox));
    this.diagPanel = make(d, 'pre', {
      class: 'diag',
      role: 'log',
      'aria-label': t('set_diagnostics'),
    });
    this.diagPanel.hidden = true;

    this.forgetBtn = make(d, 'button', { type: 'button' }, t('forget_page'));
    this.forgetBtn.style.fontSize = '14px';
    let armed: ReturnType<typeof setTimeout> | undefined;
    this.forgetBtn.addEventListener('click', () => {
      // Two presses within 4 seconds: the second one confirms (FR-14).
      if (armed === undefined) {
        this.forgetBtn.textContent = t('forget_page_confirm');
        armed = setTimeout(() => {
          armed = undefined;
          this.forgetBtn.textContent = t('forget_page');
        }, 4000);
        return;
      }
      clearTimeout(armed);
      armed = undefined;
      this.forgetBtn.textContent = t('forget_page');
      actions.forgetPage();
    });
    this.panel.append(this.forgetBtn);

    applyStyle(root, d, STYLE);
    root.append(this.panel, this.shotMenu, this.bar, this.toastBox, this.diagPanel);
  }

  private settingsSnapshot: Settings | null = null;

  /** The settings the bar last showed, used to turn a control change into a stored change. */
  private current(): Settings {
    if (!this.settingsSnapshot) throw new Error('Bar.sync must run before user input');
    return this.settingsSnapshot;
  }

  private setColor(color: string): void {
    const group = styleGroup(this.current().tool);
    this.actions.update({ colors: { ...this.current().colors, [group]: color.toLowerCase() } });
  }

  private addSlider(key: string, label: string, min: number, max: number, step: number): void {
    const input = make(this.doc, 'input', {
      type: 'range',
      min: String(min),
      max: String(max),
      step: String(step),
      'aria-label': label,
    });
    const out = make(this.doc, 'output');
    input.addEventListener('input', () => {
      this.onSlider(key, Number(input.value));
    });
    this.sliders.set(key, { input, out });
    this.panel.append(make(this.doc, 'label', {}, label, input, out));
  }

  private onSlider(key: string, value: number): void {
    const s = this.current();
    const group = styleGroup(s.tool);
    if (key === 'width') this.actions.update({ widths: { ...s.widths, [group]: value } });
    else if (key === 'alpha')
      this.actions.update({ alphas: { ...s.alphas, [group]: value / 100 } });
    else if (key === 'glow') this.actions.update({ glow: value });
    else this.actions.update({ seconds: value });
  }

  /** Shows a short message above the bar; errors stay longer. */
  toast(text: string, error = false): void {
    clearTimeout(this.toastTimer);
    this.toastBox.textContent = text;
    this.toastBox.classList.toggle('error', error);
    this.toastBox.hidden = false;
    this.toastTimer = setTimeout(
      () => {
        this.toastBox.hidden = true;
      },
      error ? 5000 : 2200,
    );
  }

  setMinimized(value: boolean): void {
    this.minimized = value;
    for (const part of this.toolsAndMore) part.hidden = value;
    this.bar.classList.toggle('min', value);
    this.minBtn.replaceChildren(icon(this.doc, value ? 'expand' : 'collapse'));
    const label = t(value ? 'action_expand' : 'action_minimize');
    this.minBtn.title = label;
    this.minBtn.setAttribute('aria-label', label);
    if (value) this.closePanel();
  }

  /** Shows the pen diagnostics text (empty hides the panel). */
  showDiagnostics(text: string): void {
    this.diagPanel.textContent = text;
    this.diagPanel.hidden = text === '';
  }

  private closeShotMenu(): boolean {
    const wasOpen = !this.shotMenu.hidden;
    this.shotMenu.hidden = true;
    this.shotBtn.setAttribute('aria-expanded', 'false');
    return wasOpen;
  }

  /**
   * Closes the settings panel and the capture menu; returns true when one was open (so Escape can
   * use it). `keepMenu` leaves the capture menu alone.
   */
  closePanel(keepMenu = false): boolean {
    const menuWasOpen = !keepMenu && this.closeShotMenu();
    const wasOpen = !this.panel.hidden;
    this.panel.hidden = true;
    this.settingsBtn.setAttribute('aria-pressed', 'false');
    return wasOpen || menuWasOpen;
  }

  /** Brings every control in line with the settings and the runtime state. */
  sync(settings: Settings, state: BarState, canUndo: boolean, canRedo: boolean): void {
    this.settingsSnapshot = settings;
    if (settings.tool !== 'eraser') this.toolBeforeEraser = settings.tool;
    const group = styleGroup(settings.tool);
    for (const [tool, b] of this.toolButtons) {
      b.setAttribute('aria-pressed', String(tool === settings.tool));
    }
    const color = settings.colors[group];
    for (const [value, b] of this.swatches) b.setAttribute('aria-pressed', String(value === color));
    if (this.custom.value !== color) this.custom.value = color;
    this.deleteBtn.hidden = !state.selected;
    this.undoBtn.disabled = !canUndo;
    this.redoBtn.disabled = !canRedo;
    this.pauseBtn.setAttribute('aria-pressed', String(state.paused));
    const values: Record<string, number> = {
      width: settings.widths[group],
      glow: settings.glow,
      alpha: Math.round(settings.alphas[group] * 100),
      seconds: settings.seconds,
    };
    for (const [key, { input, out }] of this.sliders) {
      const value = values[key] ?? 0;
      if (input.value !== String(value)) input.value = String(value);
      out.textContent = key === 'alpha' ? `${String(value)}%` : String(value);
    }
    const noGlow = group === 'highlighter';
    this.sliders.get('glow')?.input.toggleAttribute('disabled', noGlow);
    this.sliders.get('seconds')?.input.toggleAttribute('disabled', !settings.temporary);
    this.temporary.checked = settings.temporary;
    this.modeSelect.value = settings.inputMode;
    this.forcePen.checked = settings.forcePen;
    this.diagBox.checked = settings.diagnostics;
    this.saveBox.checked = settings.saveEnabled;
    this.penNote.textContent = state.penSeen ? t('pen_detected') : t('pen_none');
    this.bar.dataset['mode'] = state.mode;
  }
}
